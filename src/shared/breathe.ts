/**
 * Lets the page draw and listen before long work goes on. It is not a timer,
 * because browsers slow those down in a hidden tab.
 */
export const breathe = (): Promise<void> =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
