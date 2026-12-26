const HELLOS: ReadonlySet<string> = new Set(
  "say oh um uh well hi hello helloo hey hiya yo greetings howdy hola namaste good morning evening afternoon day there mossback wake up wakey is are you anyone anybody somebody someone home here can do hear listening me awake asleep island turtle please excuse old friend again it's".split(' '),
);

/** Whether somebody only said hello, or knocked, and is not waiting for an answer to anything else. */
export const isOnlyHello = (text: string): boolean => (text.toLowerCase().replace(/’/g, "'").match(/[\p{L}\d']+/gu) ?? []).every((word) => HELLOS.has(word));
