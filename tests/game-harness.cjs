const vm = require('node:vm');
const fs = require('node:fs');
function boot(width = 1200, height = 800) {
  const elements = {}, handlers = {}, noop = () => {};
  const context = new Proxy({ createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }) }, { get: (t, p) => t[p] || noop });
  const element = () => ({ textContent: '', dataset:{}, style: { setProperty: noop }, hidden: true, listeners: {}, addEventListener(name, fn) { this.listeners[name] = fn; }, setPointerCapture: noop, setAttribute: noop, getContext: () => context });
  const sandbox = { Math, Set, innerWidth: width, innerHeight: height, devicePixelRatio: 1, window: {}, addEventListener: (name, fn) => handlers[name] = fn, requestAnimationFrame: noop, localStorage: { getItem: () => 0, setItem: noop }, document: { querySelectorAll: () => [], getElementById: id => elements[id] ??= element(), body: { classList: { add: noop, remove: noop } } } };
  vm.createContext(sandbox); vm.runInContext(fs.readFileSync("abilities.js","utf8"), sandbox); vm.runInContext(fs.readFileSync("missions.js","utf8"), sandbox); vm.runInContext(fs.readFileSync('game.js', 'utf8'), sandbox);
  return { run: code => vm.runInContext(code, sandbox), elements, handlers };
}
module.exports = {boot};
