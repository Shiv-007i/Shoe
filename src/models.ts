/** Everything OFFSTEP sells. The 3D film, the flat shop and the bag all read this one list. */
export type ModelId = 'shift' | 'skid' | 'stomp' | 'slip';
export type ColorwayId = '01' | '02' | '03';
export type Palette = Record<string, string>;

export interface Way {
  id: ColorwayId;
  name: string;
  look: string;
  chip: [string, string];
  /** The colour of the world around it, the lettering in that world, and two more inks for the flat posters. */
  world: string;
  type: string;
  inks: [string, string];
  palette: Palette;
}
export interface Model {
  id: ModelId;
  code: string;
  price: number;
  /** One line for the panel, one for the poster. */
  line: string;
  shout: string;
  ways: Way[];
}

const INK = '#141416';
const PAPER = '#fbf4e6';

const shift: Palette = {
  knit: '#1b1c1f', suede: '#292a2e', synthetic: '#6a6d72', accent: '#ff3d0a', tpu: '#b4f000', foam: '#c9c5bc', foamTone: '#5f6165',
  rubber: '#242427', rubberTone: '#b4f000', lace: '#111113', lining: '#17181a', tongue: '#202125', webbing: '#151517', thread: '#8d8f94',
  eyelet: '#8f9298', insole: '#ff4f12',
};
const skid: Palette = {
  ...shift, canvas: '#f2b705', suede: '#1f1f23', synthetic: '#1f1f23', accent: '#fbf4e6', tpu: '#ff4a10', foam: '#efe7d6', foamTone: '#1f1f23',
  rubber: '#b5733a', rubberTone: '#b5733a', lace: '#fbf4e6', lining: '#fbf4e6', tongue: '#f2b705', webbing: '#1f1f23', thread: '#fbf4e6', eyelet: '#fbf4e6', insole: '#ff4a10',
};
const stomp: Palette = {
  ...shift, knit: '#8b8d94', suede: '#3b3c42', synthetic: '#c9c8c3', accent: '#ff4a10', tpu: '#ffd21a', foam: '#d6d2c8', foamTone: '#ff4a10',
  rubber: '#1d1d20', rubberTone: '#ff4a10', lace: '#ff4a10', lining: '#2b2c30', tongue: '#6f7178', webbing: '#ff4a10', thread: '#ffffff', eyelet: '#1d1d20', insole: '#ff4a10',
};
const slip: Palette = {
  ...shift, knit: '#0fb5ae', suede: '#077d7c', synthetic: '#077d7c', accent: '#ff6f59', tpu: '#ffe14d', foam: '#efe8d8', foamTone: '#ff6f59',
  rubber: '#ff6f59', rubberTone: '#ffe14d', lining: '#086b6b', webbing: '#ff6f59', thread: '#fbf4e6', insole: '#ffe14d',
};

export const MODELS: Model[] = [
  {
    id: 'shift',
    code: 'SHIFT-01',
    price: 8999,
    line: 'The runner. Windows in the heel.',
    shout: 'Late, but faster.',
    ways: [
      { id: '01', name: 'Ignite', look: 'Black and orange', chip: ['#1b1c1f', '#ff4a10'], world: '#ff6a1e', type: INK, inks: ['#ffc21a', '#e8400a'], palette: shift },
      {
        id: '02', name: 'Volt', look: 'White and lime', chip: ['#efeee8', '#a6e000'], world: '#b9ee1e', type: INK, inks: ['#fbf4e6', '#6fb800'],
        palette: {
          ...shift, knit: '#e6e5df', suede: '#c9cac6', synthetic: '#34373b', accent: '#a6e000', foam: '#dcdad3', foamTone: '#9c9d9c', lace: '#f1f0ea',
          lining: '#d8d8d2', tongue: '#deddd7', webbing: '#a6e000', thread: '#ffffff', insole: '#a6e000',
        },
      },
      {
        id: '03', name: 'Ultra', look: 'Black and violet', chip: ['#1b1c1f', '#6a35ff'], world: '#6b3bf2', type: '#0f0c1c', inks: ['#ff8fc2', '#4a1fd0'],
        palette: { ...shift, accent: '#6a35ff', tpu: '#a98cff', rubberTone: '#6a35ff', synthetic: '#54555e', insole: '#6a35ff', webbing: '#6a35ff', foam: '#c2c0c6' },
      },
    ],
  },
  {
    id: 'skid',
    code: 'SKID-02',
    price: 6499,
    line: 'The skate shoe. Flat, wide and hard to hurt.',
    shout: 'Falls are included.',
    ways: [
      { id: '01', name: 'Mustard', look: 'Yellow and black', chip: ['#f2b705', '#1f1f23'], world: '#2f5bff', type: PAPER, inks: ['#ff8fc2', '#1a3bd0'], palette: skid },
      {
        id: '02', name: 'Chalk', look: 'Cream and blue', chip: ['#efe8d8', '#2f5bff'], world: '#f7c600', type: INK, inks: ['#ff6a1e', '#fbf4e6'],
        palette: { ...skid, canvas: '#e9e2d2', suede: '#2f5bff', synthetic: '#2f5bff', accent: '#ff4a10', foamTone: '#2f5bff', tongue: '#e9e2d2', webbing: '#2f5bff', insole: '#2f5bff', thread: '#ffffff' },
      },
      {
        id: '03', name: 'Cherry', look: 'Red and pink', chip: ['#d8112f', '#f9b3cf'], world: '#12a37a', type: PAPER, inks: ['#ffd21a', '#0b7d5c'],
        palette: { ...skid, canvas: '#d8112f', suede: '#f9b3cf', synthetic: '#f9b3cf', accent: '#fbf4e6', foamTone: '#d8112f', tongue: '#d8112f', webbing: '#f9b3cf', insole: '#f9b3cf', thread: '#d8112f' },
      },
    ],
  },
  {
    id: 'stomp',
    code: 'STOMP-03',
    price: 11999,
    line: 'The high-top. Tall, loud, bad at sneaking.',
    shout: 'Tell the neighbours.',
    ways: [
      { id: '01', name: 'Concrete', look: 'Grey and orange', chip: ['#8b8d94', '#ff4a10'], world: '#ff8fc2', type: INK, inks: ['#ffd21a', '#ff5a9e'], palette: stomp },
      {
        id: '02', name: 'Moss', look: 'Olive and sand', chip: ['#4c5b34', '#e3d3a0'], world: '#ff6a1e', type: INK, inks: ['#fbf4e6', '#d9480a'],
        palette: { ...stomp, knit: '#566539', suede: '#2f3822', synthetic: '#a9b08a', accent: '#e3d3a0', foam: '#d8cfae', foamTone: '#2f3822', rubberTone: '#e3d3a0', lace: '#e3d3a0', webbing: '#e3d3a0', tongue: '#404c2b', insole: '#e3d3a0' },
      },
      {
        id: '03', name: 'Midnight', look: 'Navy and sky', chip: ['#18224a', '#7fdcf5'], world: '#9be8f2', type: INK, inks: ['#3f62ff', '#fbf4e6'],
        palette: { ...stomp, knit: '#1c2857', suede: '#111838', synthetic: '#3f62ff', accent: '#7fdcf5', tpu: '#ff8fc2', foam: '#dfe3ea', foamTone: '#3f62ff', rubberTone: '#3f62ff', lace: '#7fdcf5', webbing: '#7fdcf5', tongue: '#1c2857', insole: '#7fdcf5' },
      },
    ],
  },
  {
    id: 'slip',
    code: 'SLIP-04',
    price: 5499,
    line: 'No laces. Step in, leave.',
    shout: 'Laces are a hobby.',
    ways: [
      { id: '01', name: 'Lagoon', look: 'Teal and coral', chip: ['#0fb5ae', '#ff6f59'], world: '#ffe14d', type: INK, inks: ['#19b7f0', '#fbf4e6'], palette: slip },
      {
        id: '02', name: 'Peach', look: 'Peach and pink', chip: ['#ffb199', '#ff3d7f'], world: '#5b36e8', type: PAPER, inks: ['#ff8fc2', '#3f1fc0'],
        palette: { ...slip, knit: '#ffae94', suede: '#ff8466', synthetic: '#ff8466', accent: '#fff6ee', tpu: '#ff3d7f', foamTone: '#ff3d7f', rubber: '#ff3d7f', rubberTone: '#fff6ee', lining: '#e8705a', webbing: '#ff3d7f', insole: '#ff3d7f' },
      },
      {
        id: '03', name: 'Ink', look: 'Black and white', chip: ['#17181b', '#ffffff'], world: '#19c2a0', type: INK, inks: ['#ffd21a', '#0f9d81'],
        palette: { ...slip, knit: '#1b1c20', suede: '#2e2f35', synthetic: '#2e2f35', accent: '#f4f1ea', tpu: '#f4f1ea', foam: '#f0ede6', foamTone: '#1b1c20', rubber: '#1b1c20', rubberTone: '#f4f1ea', lining: '#101114', webbing: '#f4f1ea', insole: '#f4f1ea' },
      },
    ],
  },
];
export const modelOf = (id: ModelId) => MODELS.find((m) => m.id === id)!;
export const wayOf = (model: ModelId, way: ColorwayId) => modelOf(model).ways.find((w) => w.id === way)!;
