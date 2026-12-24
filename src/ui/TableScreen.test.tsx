// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { shuffle, type Rank } from '../game/cards';
import { h } from '../game/testHelpers';
import { DEFAULT_SETTINGS, type Settings } from '../storage';
import TableScreen from './TableScreen';

vi.mock('../game/cards', async (original) => {
  const cards = await original<typeof import('../game/cards')>();
  return { ...cards, shuffle: vi.fn(cards.shuffle) };
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (Element.prototype as Partial<Element>).animate;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const tick = async (ms: number) => {
  for (let i = 0; i < ms; i += 50) await act(async () => void vi.advanceTimersByTime(50));
};

function setup(shoe: Rank[], change: Partial<Settings> = {}) {
  vi.mocked(shuffle).mockReturnValue(h(...shoe, ...Array<Rank>(208 - shoe.length).fill('10')));
  const settings: Settings = { ...DEFAULT_SETTINGS, step: 2, pace: 'fast', others: 0, ...change };
  const view = render(<TableScreen settings={settings} onFinish={() => {}} />);
  const cards = () => view.container.querySelectorAll('.card').length;
  const button = (name: string) =>
    view.getByRole('button', { name }) as HTMLButtonElement;
  return { ...view, cards, button };
}

const press = (key: string, more: object = {}) => fireEvent.keyDown(document.body, { key, ...more });

test.each([
  ['h', 5],
  ['H', 5],
  ['d', 5],
  ['s', 4],
])('the %s key plays', async (key, cards) => {
  const t = setup(['5', '10', '6', '10', '2']);
  await tick(1600);
  expect(t.button('Hit').disabled).toBe(false);
  press(key);
  expect(t.cards()).toBe(cards);
  expect(t.button('Hit').disabled).toBe(true);
});

test('the P key splits', async () => {
  const t = setup(['8', '6', '8', '10', '2', '3']);
  await tick(1600);
  press('p');
  await tick(600);
  expect(t.getByText(/1\+1/)).toBeTruthy();
});

test('number keys bet', async () => {
  const t = setup([], { step: 3 });
  press('4');
  await tick(400);
  expect(t.cards()).toBe(1);
  expect(t.getByText(/You · 4/)).toBeTruthy();
});

test('shortcuts, held keys and typing in a box do not play', async () => {
  const t = setup(['5', '10', '6', '10', '2']);
  await tick(1600);
  press('d', { metaKey: true });
  press('s', { ctrlKey: true });
  press('h', { altKey: true });
  press('h', { repeat: true });
  const box = document.body.appendChild(document.createElement('input'));
  fireEvent.keyDown(box, { key: 'h' });
  box.remove();
  expect(t.cards()).toBe(4);
  expect(t.button('Hit').disabled).toBe(false);
});

test('a seat tapped mid-round shows Next round', async () => {
  const t = setup([], { others: 2 });
  await tick(400);
  fireEvent.click(t.button('Seat 2'));
  expect(t.getByText('Next round')).toBeTruthy();
  fireEvent.click(t.button('Seat 2'));
  expect(t.queryByText('Next round')).toBeNull();
});

test('Strategy opens and closes the chart', async () => {
  const t = setup([]);
  await tick(100);
  fireEvent.click(t.button('Strategy'));
  expect(t.getByRole('dialog', { name: 'Basic strategy' })).toBeTruthy();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(t.queryByRole('dialog')).toBeNull();
  fireEvent.click(t.button('Strategy'));
  fireEvent.click(t.button('Close'));
  expect(t.queryByRole('dialog')).toBeNull();
});

test('results show on his seat, and a bust on any seat', async () => {
  // Seat 2 (app) hits 16 against a 10 and busts; he stands on 20 and wins.
  const t = setup(['10', '10', '10', '6', '10', '9', '10'], { others: 1 });
  await tick(3000);
  expect(t.getByText('Bust')).toBeTruthy();
  press('s');
  await tick(400);
  expect(t.getByText('Won')).toBeTruthy();
});

/** jsdom has no animations, so record the calls instead. */
function stubAnimate() {
  const animate = vi.fn(() => ({ cancel() {} }) as Animation);
  Element.prototype.animate = animate;
  return animate;
}

test('each dealt card moves the card and the arm once', async () => {
  const animate = stubAnimate();
  const t = setup([]);
  await tick(350);
  expect(t.cards()).toBe(1);
  expect(t.container.querySelector('.arm')).toBeTruthy();
  expect(animate).toHaveBeenCalledTimes(2);
});

test('resizing mid-round moves the same cards and deals nothing again', async () => {
  const animate = stubAnimate();
  const t = setup([], { others: 2 });
  await tick(1600);
  const cards = () => [...t.container.querySelectorAll<HTMLElement>('.card')];
  const before = cards();
  const places = before.map((c) => c.style.transform);
  const calls = animate.mock.calls.length;
  vi.stubGlobal('innerWidth', 375);
  fireEvent(window, new Event('resize'));
  expect(cards()).toEqual(before);
  expect(cards().map((c) => c.style.transform)).not.toEqual(places);
  expect(animate).toHaveBeenCalledTimes(calls);
});

test('with reduced motion there is no arm and moves work at once', async () => {
  const animate = stubAnimate();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const t = setup(['5', '10', '4', '10', '2']);
  await tick(1300);
  expect(t.button('Hit').disabled).toBe(false);
  press('h');
  expect(t.cards()).toBe(5);
  expect(t.button('Hit').disabled).toBe(false);
  expect(t.container.querySelector('.arm')).toBeNull();
  expect(animate).not.toHaveBeenCalled();
});

test('cards sliding to the tray are not read as on the table', async () => {
  stubAnimate();
  const t = setup([]);
  await tick(1600);
  press('s');
  await tick(300); // hole card
  const left = () => t.container.querySelectorAll('.card.leaving');
  for (let i = 0; i < 40 && left().length === 0; i++) await tick(50);
  expect(left()).toHaveLength(4);
  left().forEach((c) => expect(c.getAttribute('aria-hidden')).toBe('true'));
  expect(t.container.querySelectorAll('.card:not(.leaving)')).toHaveLength(0);
  await tick(350);
  expect(left()).toHaveLength(0);
});

test('holding Enter on a button does not press it over and over', async () => {
  const t = setup([]);
  await tick(1600);
  const stand = t.button('Stand');
  // fireEvent returns false when the browser's own action (the click) was prevented.
  expect(fireEvent.keyDown(stand, { key: 'Enter' })).toBe(true);
  expect(fireEvent.keyDown(stand, { key: 'Enter', repeat: true })).toBe(false);
});
