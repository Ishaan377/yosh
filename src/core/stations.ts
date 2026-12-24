/** One thing to check. `claim` is what the camera is asked to confirm. */
export interface Station {
  id: string
  name: string
  call: string
  claim: string
  /** Words that name the thing. */
  objects: string[]
  /** Words that say it is safe, and words that say it is not. */
  safe: string[]
  unsafe: string[]
  /** Whole phrases the listener compares the sound against. */
  says: { safe: string[]; unsafe: string[] }
  /** Whether a photo can show this at all. If it can't, the check rests on the person and no photo is sent. */
  camera?: 'yes' | 'partly' | 'no'
}

export const STATIONS = {
  stove: { id: 'stove', name: 'Stove', call: 'Stove off', claim: 'The stove is off: no flame and nothing is heating.', objects: ['stove', 'gas', 'hob', 'cooker', 'burner', 'cooktop'], safe: ['off', 'out'], unsafe: ['on', 'lit', 'burning'], says: { safe: ['Stove off.', 'The stove is off.', 'Gas off.'], unsafe: ['Stove on.', 'The stove is on.', 'Gas on.'] } },
  tap: { id: 'tap', name: 'Tap', call: 'Tap off', claim: 'The tap is off: no water is coming out.', objects: ['tap', 'faucet', 'water', 'sink'], safe: ['off', 'closed', 'shut'], unsafe: ['on', 'running', 'open', 'dripping'], says: { safe: ['Tap off.', 'The tap is off.', 'Water off.'], unsafe: ['Tap on.', 'The tap is on.', 'Water on.'] } },
  lamp: { id: 'lamp', name: 'Lights', call: 'Lights off', claim: 'The light or lamp is off.', objects: ['light', 'lights', 'lamp'], safe: ['off', 'out'], unsafe: ['on', 'lit'], says: { safe: ['Lights off.', 'Light off.', 'The lights are off.'], unsafe: ['Lights on.', 'Light on.', 'The lights are on.'] } },
  plug: { id: 'plug', name: 'Plug', call: 'Plug out', claim: 'The appliance is unplugged: nothing is plugged into the socket.', objects: ['plug', 'socket', 'iron', 'heater', 'charger'], safe: ['out', 'off', 'unplugged'], unsafe: ['in', 'on', 'plugged'], says: { safe: ['Plug out.', "It's unplugged.", 'The plug is out.'], unsafe: ['Plug in.', "It's plugged in.", 'The plug is in.'] } },
  window: { id: 'window', name: 'Window', call: 'Window closed', claim: 'The window is closed.', objects: ['window', 'windows'], safe: ['closed', 'shut', 'locked'], unsafe: ['open'], says: { safe: ['Window closed.', 'The window is closed.', 'Window shut.'], unsafe: ['Window open.', 'The window is open.'] } },
  door: { id: 'door', name: 'Door', call: 'Door locked', claim: 'The door is closed.', objects: ['door', 'gate', 'lock', 'padlock'], safe: ['locked', 'closed', 'shut'], unsafe: ['open', 'unlocked'], says: { safe: ['Door locked.', 'The door is locked.', 'Door closed.'], unsafe: ['Door open.', 'Door unlocked.', 'The door is open.'] } },
} satisfies Record<string, Station>

export type StationId = keyof typeof STATIONS

export interface Line { id: string; name: string; stations: Station[] }

export const HOME_LINE: Line = { id: 'home', name: 'Leaving home', stations: [STATIONS.stove, STATIONS.tap, STATIONS.lamp, STATIONS.door] }
