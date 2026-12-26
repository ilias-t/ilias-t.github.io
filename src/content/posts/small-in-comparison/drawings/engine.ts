import { airplane, outlines, path, stand } from './plane';
import { svg } from './marks';

const parts = ['pylon', 'cone', 'core', 'cowl'] as const;

/** The engine from the 737-800's (0) to the MAX's (1), with the old one dashed behind it. */
export const still = () => {
  const max = airplane({ model: 2 }), old = airplane({ model: 1 }), o = outlines(max);
  return svg(162, 'The new engine is bigger than the old one, and sits higher and farther forward.',
    `<g transform="translate(318 158) scale(1.06)"><g class="new" transform="${stand(max)}">${path('body', o.body)}${path('pylon', o.pylon)}${path('wing', o.wing)}${path('cone', o.cone, 'core')}${path('core', o.core)}${path('cowl', o.cowl, 'cowl mark')}</g>`
    + `<g transform="${stand(old)}"><path class="was" d="${outlines(old).cowl}"/></g></g><path class="ground" d="M0 158H344"/>`);
};

export const start = (figure: HTMLElement) => {
  const engine = figure.querySelector('.new')!, slider = figure.querySelector('input')!;
  const draw = () => {
    const p = airplane({ model: 1 + slider.valueAsNumber }), o = outlines(p);
    engine.setAttribute('transform', stand(p));
    for (const part of parts) engine.querySelector(`[data-part="${part}"]`)!.setAttribute('d', o[part]);
  };
  slider.addEventListener('input', draw);
  draw();
};
