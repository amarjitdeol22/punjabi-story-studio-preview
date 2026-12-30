// 01 — Workspace state
const get = id => document.getElementById(id);
const workspace = document.querySelector('.workspace');
const viewport = get('viewport');
const surface = get('surface');
const ctx = surface.getContext('2d');
const sizes = { left: 26, right: 26, upper: 50 };
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const people = [];
const links = [];
const views = {
  characters: { scale: 1, x: 0, y: 0 },
  relationships: { scale: 1, x: 0, y: 0 }
};
let mode = 'characters';
let width = 0;
let height = 0;
// 02 — Responsive workspace and drawing buffer
function syncSurface() {
  width = viewport.clientWidth;
  height = viewport.clientHeight;
  const density = window.devicePixelRatio || 1;
  surface.style.width = width + 'px';
  surface.style.height = height + 'px';
  surface.width = Math.round(width * density);
  surface.height = Math.round(height * density);
  ctx.setTransform(density, 0, 0, density, 0, 0);
  render();
}
function layout() {
  const availableWidth = Math.max(1, workspace.clientWidth - 18);
  const availableHeight = Math.max(1, workspace.clientHeight - 9);
  get('left').style.width = availableWidth * sizes.left / 100 + 'px';
  get('right').style.width = availableWidth * sizes.right / 100 + 'px';
  get('upper').style.height = availableHeight * sizes.upper / 100 + 'px';
  syncSurface();
}
for (const divider of document.querySelectorAll('.divider')) {
  const side = divider.dataset.side;
  const vertical = side === 'upper';
  const axis = vertical ? 'clientY' : 'clientX';
  const direction = side === 'right' ? -1 : 1;
  let drag = null;
  function resize(value) {
    const opposite = side === 'left' ? 'right' : 'left';
    const maximum = vertical ? 85 : Math.min(55, 75 - sizes[opposite]);
    sizes[side] = clamp(value, vertical ? 20 : 12, maximum);
    layout();
  }
  divider.onpointerdown = event => {
    drag = { point: event[axis], size: sizes[side] };
    divider.setPointerCapture(event.pointerId);
    divider.classList.add('active');
  };
  divider.onpointermove = event => {
    if (!drag) return;
    const extent = vertical ? workspace.clientHeight - 9 : workspace.clientWidth - 18;
    resize(drag.size + (event[axis] - drag.point) / Math.max(1, extent) * 100 * direction);
  };
  divider.onpointerup = divider.onpointercancel = divider.onlostpointercapture = () => {
    drag = null;
    divider.classList.remove('active');
  };
  divider.onkeydown = event => {
    const keys = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    resize(sizes[side] + (event.key === keys[1] ? 2 : -2) * direction);
  };
}
// 03 — Canvas drawing
function box(x, y, w, h, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
function text(value, x, y, size, color) {
  ctx.font = size + 'px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}
function render() {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#292A2E';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#515258';
  for (let y = 9; y < height; y += 18) {
    for (let x = 9; x < width; x += 18) {
      ctx.beginPath();
      ctx.arc(x, y, .8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const view = views[mode];
  ctx.save();
  ctx.translate(width / 2 + view.x, height / 2 + view.y);
  ctx.scale(view.scale, view.scale);
  if (mode === 'relationships') {
    for (const link of links) {
      const a = people.find(p => p.id === link.from)?.positions[mode];
      const b = people.find(p => p.id === link.to)?.positions[mode];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = '#777983';
      ctx.stroke();
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      box(x - 24, y - 8, 48, 16, 3, '#292A2E');
      text(link.label, x, y, 9, '#C5C5CD');
    }
  }
  for (const person of people) {
    if (mode === 'relationships' && people.length < 2) continue;
    const { x, y } = person.positions[mode];
    const card = mode === 'characters';
    if (card) box(x - 40, y - 32, 80, 64, 5, '#303137', '#515258');
    const centerY = y + (card ? -9 : 0);
    ctx.beginPath();
    ctx.arc(x, centerY, card ? 13 : 19, 0, Math.PI * 2);
    ctx.fillStyle = '#34353B';
    ctx.fill();
    ctx.strokeStyle = person.color;
    ctx.stroke();
    text(Array.from(person.name)[0], x, centerY, 12, person.color);
    text(person.name, x, y + (card ? 19 : 32), 11, person.color);
  }
  ctx.restore();
  get('zoom').textContent = Math.round(view.scale * 100) + '%';
  get('add').hidden = mode !== 'characters';
  get('add').classList.toggle('compact', people.length > 0);
  get('empty').textContent = mode === 'relationships' && links.length === 0
    ? (people.length < 2 ? 'No relationships yet — add at least two characters' : '') : '';
}
// 04 — Canvas navigation
let drag = null;
viewport.onpointerdown = event => {
  if (event.target.closest('button, .tools')) return;
  const view = views[mode];
  const bounds = viewport.getBoundingClientRect();
  const x = (event.clientX - bounds.left - width / 2 - view.x) / view.scale;
  const y = (event.clientY - bounds.top - height / 2 - view.y) / view.scale;
  const person = mode === 'relationships' && people.length < 2 ? null :
    [...people].reverse().find(p => Math.abs(p.positions[mode].x - x) <= 40 && Math.abs(p.positions[mode].y - y) <= 32);
  drag = { person, x: event.clientX, y: event.clientY };
  viewport.setPointerCapture(event.pointerId);
  viewport.style.cursor = 'grabbing';
};
viewport.onpointermove = event => {
  if (!drag) return;
  const view = views[mode];
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (drag.person) {
    drag.person.positions[mode].x += dx / view.scale;
    drag.person.positions[mode].y += dy / view.scale;
  } else {
    view.x += dx;
    view.y += dy;
  }
  drag.x = event.clientX;
  drag.y = event.clientY;
  render();
};
viewport.onpointerup = viewport.onpointercancel = viewport.onlostpointercapture = () => {
  drag = null;
  viewport.style.cursor = 'grab';
};
function zoom(change) {
  views[mode].scale = clamp(views[mode].scale + change, .25, 3);
  render();
}
function fit() {
  const view = views[mode];
  if (!people.length) { Object.assign(view, { scale: 1, x: 0, y: 0 }); render(); return; }
  const points = people.map(p => p.positions[mode]);
  const minX = Math.min(...points.map(p => p.x)) - 40;
  const maxX = Math.max(...points.map(p => p.x)) + 40;
  const minY = Math.min(...points.map(p => p.y)) - 32;
  const maxY = Math.max(...points.map(p => p.y)) + 40;
  view.scale = clamp(Math.min((width - 16) / (maxX - minX), (height - 48) / (maxY - minY)), .25, 1);
  view.x = -(minX + maxX) / 2 * view.scale;
  view.y = -(minY + maxY) / 2 * view.scale - 12;
  render();
}
get('minus').onclick = () => zoom(-.15);
get('plus').onclick = () => zoom(.15);
get('fit').onclick = fit;
viewport.addEventListener('wheel', event => {
  event.preventDefault();
  zoom(event.deltaY > 0 ? -.1 : .1);
}, { passive: false });
for (const tab of document.querySelectorAll('.tabs button')) {
  tab.onclick = () => {
    mode = tab.dataset.mode;
    document.querySelectorAll('.tabs button').forEach(item => item.classList.toggle('selected', item === tab));
    render();
  };
}
// 05 — Character profile
const editor = get('editor');
const form = get('profile');
const fields = form.elements;
const genders = ['Male', 'Female', 'Transgender man', 'Transgender woman', 'Non-binary', 'Genderfluid', 'Agender', 'Bigender', 'Genderqueer', 'Two-Spirit', 'Other / Custom', 'Unspecified'];
const colors = ['#A7B7D9', '#C6A9D5', '#A3C5B1', '#D5B39C', '#D99CA5', '#D9CD9C', '#C3C5CB', '#86C9D5', '#C6A4EF'];
const sections = {
  Appearance: ['Physical appearance', 'Clothing and style'],
  Personality: ['Personality traits', 'Habits and behavior', 'Likes and dislikes'],
  Background: ['Personal history', 'Family background', 'Living situation'],
  Communication: ['Speaking style', 'Language and dialect', 'Forms of address'],
  'Story context': ['Role in story', 'Goals and motivations', 'Fears and weaknesses', 'Additional information']
};
let color = colors[0];
for (const gender of genders) fields.gender.add(new Option(gender, gender));
for (const value of colors) {
  const button = document.createElement('button');
  button.type = 'button';
  button.style.background = value;
  button.setAttribute('aria-label', 'Character color ' + value);
  button.dataset.color = value;
  button.onclick = () => { color = value; validate(); };
  get('palette').append(button);
}
for (const [name, labels] of Object.entries(sections)) {
  const section = document.createElement('details');
  section.open = name === 'Appearance';
  const summary = document.createElement('summary');
  summary.textContent = name;
  const count = document.createElement('small');
  summary.append(count);
  section.append(summary);
  for (const label of labels) {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const input = document.createElement('textarea');
    input.name = label;
    input.rows = 2;
    wrapper.append(input);
    section.append(wrapper);
  }
  get('sections').append(section);
}
function validate() {
  const custom = fields.gender.value === 'Other / Custom';
  get('customRow').hidden = !custom;
  fields.custom.required = custom;
  get('create').disabled = !fields.name.value.trim() || (custom && !fields.custom.value.trim()) || !form.checkValidity();
  get('avatar').textContent = Array.from(fields.name.value.trim())[0] || '+';
  get('avatar').style.color = color;
  get('avatar').style.borderColor = color;
  for (const button of get('palette').children) {
    button.textContent = button.dataset.color === color ? '✓' : '';
    button.setAttribute('aria-pressed', String(button.dataset.color === color));
  }
  for (const section of get('sections').children) {
    const inputs = [...section.querySelectorAll('textarea')];
    section.querySelector('small').textContent = inputs.filter(input => input.value.trim()).length + ' of ' + inputs.length + ' completed';
  }
}
form.oninput = validate;
get('add').onclick = () => {
  form.reset();
  color = colors[0];
  for (const section of form.querySelectorAll('details')) {
    section.open = ['Identity', 'Appearance'].some(name => section.querySelector('summary').textContent.startsWith(name));
  }
  validate();
  editor.showModal();
};
get('cancel').onclick = get('close').onclick = () => editor.close();
form.onsubmit = event => {
  event.preventDefault();
  validate();
  if (get('create').disabled) return;
  const data = Object.fromEntries(new FormData(form));
  data.name = data.name.trim();
  if (data.gender !== 'Other / Custom') delete data.custom;
  const index = people.length;
  const position = { x: (index % 2) * 96, y: Math.floor(index / 2) * 88 };
  people.push({
    ...data, id: crypto.randomUUID(), color,
    positions: { characters: { ...position }, relationships: { ...position } }
  });
  editor.close();
  fit();
};
// 06 — Initialization
new ResizeObserver(layout).observe(workspace);
new ResizeObserver(syncSurface).observe(viewport);
layout();
