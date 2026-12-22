// The shop catalog supplies output samples, supported controls and kit URLs.
// Room coordinates are centimetres. +X is camera right, +Y up, +Z toward the camera.
const studioLights = (() => {
  const rad = Math.PI / 180;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // Effective emitting apertures are approximate except the published 16 cm Sol 30.
  // A tube's lit area is shorter than the housing. These are not housing dimensions.
  const emitters = {
    mini:     ['spot',  4.8,  4.8,  'Adjustable spot'],
    sol:      ['panel',16,   16,    'Soft round panel'],
    blade:    ['strip', 2.96,15.6,  'Narrow strip'],
    micro:    ['spot',  3.3,  3.3,  'Adjustable spot'],
    atom:     ['flat',  2.5,  2.5,  'Pocket LED'],
    iris:     ['spot',  2.6,  2.6,  'Adjustable spot'],
    sol5:     ['panel', 6.2,  6.2,  'Small round panel'],
    flash:    ['flat',  3.8,  2.4,  'Continuous LED only'],
    max:      ['spot',  8.2,  8.2,  'Adjustable spot'],
    microRGB: ['spot',  3.3,  3.3,  'Color spot'],
    irisRGB:  ['spot',  2.6,  2.6,  'Color spot'],
    sol5RGB:  ['panel', 6.2,  6.2,  'Color panel'],
    maxRGB:   ['spot',  8.2,  8.2,  'Color spot']
  };
  const models = Object.keys(emitters);
  const title = id => catalog[id].name + (id.endsWith('RGB') ? ' Spectra' : id === 'flash' ? ' LED' : '');
  // Sol 5 Spectra's current product description specifies 1700–10000 K.
  const range = id => id === 'sol5RGB' ? [1700, 10000] : catalog[id].cct;
  const nearest = (values, x) => values.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
  function changeModel(light, model) {
    const m = catalog[model];
    const [low, high] = range(model);
    const temp = clamp(light.temp, low, high);
    return { ...light, model, temp: m.temps ? nearest(m.temps, temp) : temp,
      power: m.levels ? nearest(m.levels, light.power) : clamp(light.power, m.min || 1, 100),
      zoom: m.zoom ? clamp(light.zoom ?? m.zoom[1], ...m.zoom) : null,
      rgb: Boolean(m.rgb && light.rgb), hue: light.hue ?? 225 };
  }
  function lamp(model, az, el, cm, power, temp) {
    return changeModel({az, el, cm, power, temp, on: true}, model);
  }
  function position(light) {
    const h = light.el * rad, a = light.az * rad, d = light.cm;
    return [Math.sin(a) * Math.cos(h) * d, Math.sin(h) * d, Math.cos(a) * Math.cos(h) * d];
  }
  function sample(data, k, column) {
    const points = Object.keys(data).map(Number);
    const read = key => column == null ? data[key] : data[key][column];
    let lo = points[0];
    for (const hi of points) {
      if (k <= hi) return hi === lo ? read(lo) : read(lo) + (read(hi) - read(lo)) * (k - lo) / (hi - lo);
      lo = hi;
    }
    return read(lo);
  }
  function color(light) {
    if (light.rgb) {
      return [0, 4, 2].map(n => .025 + .975 * clamp(Math.abs((light.hue / 60 + n) % 6 - 3) - 1, 0, 1) ** 2);
    }
    // Illustrative camera white balance at 5100 K.
    const warm = clamp((5100 - light.temp) / 3400, 0, 1);
    const cool = clamp((light.temp - 5100) / 4900, 0, 1) ** .72;
    return [1 + .55 * warm - .63 * cool, 1 - .54 * warm - .15 * cool, (1 - .87 * warm) ** 2 + .65 * cool];
  }
  function profile(light) {
    const m = catalog[light.model], [shape, w, h] = emitters[light.model];
    const kelvin = light.rgb ? 6500 : light.temp;
    const beam = light.zoom ?? (shape === 'spot' ? 45 : 120);
    let centre;
    if (m.spotFlood && !light.rgb) {
      // The manufacturer's 1 m on-axis spot/flood readings anchor both zoom endpoints.
      const spot = sample(m.spotFlood, kelvin, 0), flood = sample(m.spotFlood, kelvin, 1);
      centre = flood + (spot - flood) * (m.zoom[1] - beam) / (m.zoom[1] - m.zoom[0]);
    } else {
      // When a distribution is unavailable use a diffuse emitter or a rough
      // lensed cone with spill. RGB hue and dimmer response are uncalibrated.
      const flux = sample(m.lm, kelvin);
      centre = shape === 'spot' ? flux * .44 / (2 * Math.PI * (1 - Math.cos(beam * rad * .5))) : flux / Math.PI;
      // Scale the published Max Spectra 120 W reference by the relative white output.
      if (light.model === 'maxRGB' && !light.rgb) centre = 9780 * flux / m.lm[6500];
    }
    const level = light.on ? centre * light.power / 100 : 0;
    return {shape, w, h, beam, center: level, color: color(light), position: position(light)};
  }
  return {limit:6, models, emitters, title, range, position, lamp, changeModel, profile, color};
})();
