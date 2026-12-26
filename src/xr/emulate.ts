/** Stands in for a headset while developing. The mouse and keyboard still reach the page behind it. */
export async function emulateHeadset(): Promise<void> {
  const { metaQuest3, XRDevice } = await import('iwer');
  const device = new XRDevice(metaQuest3);
  // Desktop browsers offer WebXR even when nothing is plugged in.
  device.installRuntime({ forceInstall: true });
  device.stereoEnabled = true;
  Object.assign(window, { headset: device });
}
