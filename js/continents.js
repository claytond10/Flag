// js/continents.js

export const CONTINENTS = [
  {
    key: 'all',
    label: 'All',
    outlineSvg: './continent-outlines/all.svg',
  },
  {
    key: 'North America',
    label: 'North America',
    outlineSvg: './continent-outlines/north-america.svg',
  },
  {
    key: 'South America',
    label: 'South America',
    outlineSvg: './continent-outlines/south-america.svg',
  },
  {
    key: 'Europe',
    label: 'Europe',
    outlineSvg: './continent-outlines/europe.svg',
  },
  {
    key: 'Africa',
    label: 'Africa',
    outlineSvg: './continent-outlines/africa.svg',
  },
  {
    key: 'Asia',
    label: 'Asia',
    outlineSvg: './continent-outlines/asia.svg',
  },
  {
    key: 'Oceania',
    label: 'Oceania',
    outlineSvg: './continent-outlines/oceania.svg',
  },
];

export function renderContinentBanner(container, selectedKey, onSelect) {
  if (!container) return;
  container.replaceChildren();

  for (const c of CONTINENTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'continent-chip';
    btn.classList.toggle('active', c.key === selectedKey);
    btn.setAttribute('aria-pressed', String(c.key === selectedKey));
    btn.dataset.continent = c.key;

    const icon = document.createElement('span');
    icon.className = 'continent-icon';

    const img = document.createElement('img');
    img.src = c.outlineSvg;
    img.alt = `${c.label} outline`;
    icon.append(img);

    const label = document.createElement('span');
    label.className = 'continent-label';
    label.textContent = c.label;

    btn.append(icon, label);
    btn.addEventListener('click', () => onSelect(c.key));
    container.append(btn);
  }
}