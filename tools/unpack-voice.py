"""Writes src/voice/flow-unpacked.onnx.

The larger half of the voice model has four-bit weights. That keeps the download small, but a processor works through
them slowly. This writes the same graph with a few steps in front that turn the weights into full numbers. The runtime
works those steps out once, while it loads the model. The weights themselves are not in the new file. It points to the
ones that are downloaded anyway.

    pip install onnx
    python tools/unpack-voice.py flow_lm_q4.onnx flow_lm_q4f16.onnx src/voice/flow-unpacked.onnx

The first two files are in the onnx folder of the revision that src/shared/models.ts names. Only the .onnx files are
needed, not the data beside them. The first one shows how to calculate in full numbers, and the second one where the
small weights are.
"""

import sys

import onnx
from onnx import TensorProto, helper

# Four-bit weights are stored from 0 to 15 and mean -8 to 7. Two of these eights fit into a byte.
TWO_EIGHTS = b"\x88"
# The first version in which weights may be unpacked block by block, and the file format that goes with it.
OPSET, FORMAT = 21, 10


def renamed(tensor: TensorProto, name: str) -> TensorProto:
    copy = TensorProto()
    copy.CopyFrom(tensor)
    copy.name = name
    return copy


def unpacked(name: str, shape: dict[str, int], scales: str) -> tuple[TensorProto, list[onnx.NodeProto]]:
    """What has to happen to one table of weights before it can be multiplied with."""
    blocks = shape["K"] // shape["block_size"]
    zero = TensorProto(name=f"{name}/zero", data_type=TensorProto.UINT4, dims=[shape["N"], blocks], raw_data=TWO_EIGHTS * ((shape["N"] * blocks + 1) // 2))
    return zero, [
        helper.make_node("DequantizeLinear", [name, scales, zero.name], [f"{name}/wide"], axis=1, block_size=shape["block_size"]),
        helper.make_node("Transpose", [f"{name}/wide"], [f"{name}/full"], perm=[1, 0]),
    ]


def main(full_path: str, small_path: str, out_path: str) -> None:
    model = onnx.load(full_path, load_external_data=False)
    small = onnx.load(small_path, load_external_data=False).graph
    graph = model.graph
    weights = {tensor.name: tensor for tensor in small.initializer}
    constants = {node.output[0]: node.attribute[0].t for node in small.node if node.op_type == "Constant"}
    tables = {node.input[1]: ({a.name: a.i for a in node.attribute}, node.input[2]) for node in graph.node if node.op_type == "MatMulNBits"}

    kept: list[TensorProto] = []
    first: list[onnx.NodeProto] = []
    rest: list[onnx.NodeProto] = []

    def keep(tensor: TensorProto, name: str, wanted: int) -> None:
        """Takes over a tensor of the small file, and widens it if the calculation wants larger numbers."""
        if tensor.data_type == wanted:
            kept.append(renamed(tensor, name))
            return
        kept.append(renamed(tensor, f"{name}/half"))
        first.append(helper.make_node("Cast", [f"{name}/half"], [name], to=wanted))

    for tensor in graph.initializer:
        source = weights[tensor.name]
        if tensor.name not in tables:
            keep(source, tensor.name, tensor.data_type)
            continue
        shape, _ = tables[tensor.name]
        if shape["K"] % shape["block_size"] != 0:
            raise ValueError(f"{tensor.name} does not fill its last block, so it cannot be read in one go.")
        packed = renamed(source, tensor.name)
        packed.data_type = TensorProto.UINT4
        del packed.dims[:]
        packed.dims.extend([shape["N"], shape["K"]])
        kept.append(packed)

    for name, (shape, scales) in tables.items():
        zero, steps = unpacked(name, shape, scales)
        kept.append(zero)
        first.extend(steps)

    for node in graph.node:
        if node.op_type == "MatMulNBits":
            rest.append(helper.make_node("MatMul", [node.input[0], f"{node.input[1]}/full"], list(node.output), name=node.name))
        elif node.op_type == "Constant" and node.attribute[0].t.external_data:
            keep(constants[node.output[0]], node.output[0], node.attribute[0].t.data_type)
        else:
            rest.append(node)

    del graph.initializer[:], graph.node[:], graph.value_info[:], model.opset_import[:]
    graph.initializer.extend(kept)
    graph.node.extend(first + rest)
    model.opset_import.extend([helper.make_opsetid("", OPSET)])
    model.ir_version = FORMAT
    onnx.save(model, out_path)
    print(f"{len(first)} steps in front of {len(rest)}, written to {out_path}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
