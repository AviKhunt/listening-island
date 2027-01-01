# Listening Island

Visit the island: https://listening-island.vercel.app/play/

<a href="docs/film.mp4">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/turtle.jpg">
    <img src="docs/awakening.webp" alt="The head of a giant turtle rises behind a green hill above the clouds, opens its eyes and says hello">
  </picture>
</a>

The picture leads to a film of a whole visit. It is about a minute and a half long and has sound.

High above the clouds there is an island that nobody has spoken to for a very long time. You say hello, the ground shakes, and the island turns out to be the back of a very old turtle called Mossback.

Listening Island runs in a browser tab. You talk to the turtle out loud or by typing, it answers, and what you say changes the sky. It remembers your name and what you told it, and every memory grows a flower you can touch.

You can draw on its night sky, and the stars move until they match your drawing. Then you take a picture of it with the turtle and send it to somebody. It also likes to be stroked.

You can also practice with it. Say "practice an interview" and the turtle asks a question, listens until you are done, and tells you how you sounded.

There is no account, no server and no API key. Everything you see and hear is made by code while you watch. The island uses no 3D models, no textures and no sound files.

The project also has a [website](https://listening-island.vercel.app). The island lives behind that page too. You can wake the turtle there, and it stays beside the text while you read, looks where you point and answers. The page takes on the colors of whatever sky you ask for. A device that cannot draw the island, or a visitor who prefers less movement, gets the same page with pictures and short films.

The caption under each picture is what you say to get there.

| ![The turtle and the forest on its back drift past a purple nebula](docs/space.jpg) | ![The turtle swims under water between jellyfish and bubbles](docs/sea.jpg) |
| :---: | :---: |
| Take me to space | Dive into the ocean |
| ![Stars spell the name Avi in front of green northern lights](docs/stars.jpg) | ![A whale dives past the turtle at sunset](docs/whale.jpg) |
| Write my name in the stars | Bring the whale |
| ![The forest on the turtle has turned orange and red in low sunlight](docs/autumn.jpg) | ![Paper lanterns rise around the turtle at dusk](docs/lanterns.jpg) |
| Turn it to autumn | Release the lanterns |

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:5173 in Chrome. This is the website. The island is at http://localhost:5173/play/. You need Node 22 or newer.

## Things to say

| Say this | What happens |
| --- | --- |
| Let there be a thunderstorm | The weather turns. Snow, rain, fog and a clear sky work too |
| Set the time to 6:30 am | The sun moves to where it belongs |
| Turn it to autumn | The season changes, leaves and all |
| Show me the northern lights | Also a rainbow, fireworks, lanterns or a meteor shower |
| Bring the whale | Something large comes by |
| Write my name in the stars | It does, once it knows your name |
| Plant a tree | A tree grows where you stand |
| Take me to space | You leave with the whole island |
| Dive into the ocean | The same, in the other direction |
| Show me all of you | You step back far enough to see the turtle |
| Sing me a song | It sings |
| Let me draw something | You draw on the sky with your finger or your mouse |
| Take a picture | It holds still, and you can save or share what you see |
| Practice an interview | It asks, listens and measures how you speak |
| Practice a talk | The same, without a question |

You can also just talk to it, or stroke its head. Drag anywhere else to look around, click the ground to walk, or use the arrow keys.

The button in the corner opens a panel. There you can read what it remembers and what you talked about, delete either of them, and set the volume of the voice, the music and the weather.

## Draw in its sky

![A small sailing boat made of stars above the turtle, who looks up at you from below](docs/drawing.jpg)

Press Draw, and the sky turns dark and clear. Whatever you draw on it becomes a place for the stars to go to, and up to 1,500 of them leave their own places and gather along your lines. The drawing belongs to the sky and not to the screen, so it stays where it is when you look around.

Press Picture, and the turtle looks at you and holds still. The picture is made on your device and stays there until you share it.

## Practice out loud

![The turtle at night between lanterns, beside a card with the question, the length and the pace of an answer](docs/practice.jpg)

Saying an answer out loud once makes the second time easier, and not everybody has somebody to say it to. In an interview Mossback asks one of twelve common questions and then says nothing until you say "I am done". The longer you speak, the more lights come into the sky.

Then you see how long you spoke, your words per minute, your longest silence and the words you lean on, such as "you know" or "basically". A line shows where you spoke and where you were silent. You can read what it heard, answer once more and compare both tries.

You can open it directly with [an interview](https://listening-island.vercel.app/play/?practice=interview) or [a talk](https://listening-island.vercel.app/play/?practice=talk).

Everything is measured on your device, and none of it is saved. It measures how you speak and not whether your answer is right. The hearing model tends to leave out "um" and "uh", so it counts fewer of those than you say.

## How it works

```mermaid
flowchart LR
  You -->|speak| Hearing
  You -->|type| Mind
  Hearing --> Mind
  Mind <--> Memory
  Mind -->|a wish| World
  Mind -->|an answer| Voice
```

The turtle: Its body is described by distance functions and turned into a mesh in a background worker. The neck follows a curve and the head moves on damped springs.

The clouds: Near clouds are ray marched. Far clouds are a layered mesh, which costs much less. Phones and headsets use the mesh everywhere.

The mind: Wishes are understood by rules, so the sky answers at once. Prepared lines cover the common questions. A small optional model compares what you said with examples, so a wish in your own words works too. A language model, also optional, handles the rest.

Serious things: When somebody sounds like they are in danger, the story stops and the page shows where to find real help. Word patterns look for this first, and the small model looks again once you have it. The language model never answers without that second look. While you practice, the small model is wrong too often to interrupt you, so its doubts only add a line about where to find help to the results. This will not catch every sentence.

The voice: A small neural voice speaks, and a quiet second one an octave lower is added while it plays. Music and weather step back so that every word stays clear. The model is downloaded in four-bit numbers and unpacked once while it loads, which makes it more than twice as fast on a processor. The graph for that is `src/voice/flow-unpacked.onnx`, made from the original by `tools/unpack-voice.py`. Until you download the voice, Mossback hums and you read the words.

The music: It is composed as you listen, with a different mood for dawn, day, dusk, night, rain, space and sea.

Smooth pictures: Every shader is prepared and drawn once before it is needed, so the first snow does not stutter. On an Apple M3 Pro it holds 60 frames a second at 1440 by 860 on the highest setting.

## Downloads

Typing needs no download. The rest is offered one at a time, or all at once on the website. It is kept in the browser and runs on your own device. What you say never leaves it.

| Part | Model | Size | License |
| --- | --- | --- | --- |
| Speaking | [phonon-31m-en](https://huggingface.co/onnx-community/phonon-31m-en-ONNX) | 42 MB | Apache 2.0 |
| Hearing | [moonshine-base](https://huggingface.co/onnx-community/moonshine-base-ONNX) | 67 MB | MIT |
| Meaning | [all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) | 24 MB | Apache 2.0 |
| Free conversation | [LFM2.5-1.2B-Instruct](https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-ONNX) | 764 MB | LFM 1.0 |

Free conversation brings the meaning model along if you do not have it yet.

The island itself is 32 MB and can be downloaded too. A service worker then opens it without the internet, together with every model you have. You can also install it from the website, and it gets an icon like any other app. In the development server this download is switched off, so use `npm run build` and `npm run preview` to try it.

## Tests

```bash
npm test
npm run test:e2e
```

The first runs the unit tests. The second builds the site and visits it in Chrome, including a whole visit without a mouse, one on a phone and one in an emulated headset.

## Limits

Virtual reality: It works in an emulator. It has not been tried in a real headset yet.

Browsers: It was tested in Chrome, in the engine Safari uses on a Mac and on a simulated iPhone. A real iPhone and Firefox have not been tried yet.

Language: Mossback only speaks and understands English.

Free conversation: The language model needs WebGPU and is not offered on phones.

## Credits

Drawing: [three.js](https://threejs.org), MIT.

Running the models: [Transformers.js](https://github.com/huggingface/transformers.js), Apache 2.0, and [ONNX Runtime Web](https://onnxruntime.ai), MIT.

Typefaces: Inknut Antiqua and Alegreya Sans, SIL Open Font License.

The code is under the [MIT license](LICENSE).
