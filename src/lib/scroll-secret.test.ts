import { afterEach, expect, it, vi } from "vitest";
import { initScrollSecret } from "./scroll-secret";

function setup(mouse: boolean) {
  const windowTarget = Object.assign(new EventTarget(), {
    innerHeight: 600, scrollY: 400,
    matchMedia: () => ({ matches: mouse }),
  });
  const documentTarget = Object.assign(new EventTarget(), {
    documentElement: { scrollHeight: 1000 },
    querySelector: (): object | null => null,
  });
  vi.stubGlobal("window", windowTarget);
  vi.stubGlobal("document", documentTarget);
  const classes = new Set<string>();
  const element = { classList: classes } as unknown as HTMLElement;
  // DOMTokenList uses remove rather than Set's delete.
  Object.assign(classes, { remove: classes.delete.bind(classes) });
  function wheel(deltaY = 100) {
    windowTarget.dispatchEvent(Object.assign(new Event("wheel"), { deltaY }));
  }
  function pull(distance = 100) {
    const touch = (type: string, clientY: number) =>
      windowTarget.dispatchEvent(Object.assign(new Event(type), { touches: [{ clientY }] }));
    touch("touchstart", 500);
    touch("touchmove", 500 - distance / 2);
    touch("touchmove", 500 - distance);
  }
  function scrollTo(scrollY: number) {
    windowTarget.scrollY = scrollY;
    windowTarget.dispatchEvent(new Event("scroll"));
  }
  return { wheel, pull, scrollTo, classes, element, documentTarget };
}

afterEach(() => vi.unstubAllGlobals());

it("reveals only after repeated bottom scrolling, resets upward, and stops listening on navigation", () => {
  const { wheel, classes, element, documentTarget } = setup(true);
  initScrollSecret(element);
  for (let i = 0; i < 5; i++) wheel();
  expect(classes.has("visible")).toBe(false);
  wheel();
  expect(classes.has("visible")).toBe(true);
  wheel(-100);
  expect(classes.has("visible")).toBe(false);
  documentTarget.dispatchEvent(new Event("astro:before-swap"));
  for (let i = 0; i < 8; i++) wheel();
  expect(classes.has("visible")).toBe(false);
});

it("reveals after three pulls past the bottom on touch screens, and hides on the way up", () => {
  const { pull, scrollTo, classes, element } = setup(false);
  initScrollSecret(element);
  for (let i = 0; i < 5; i++) pull(20);
  pull();
  pull();
  expect(classes.has("visible")).toBe(false);
  pull();
  expect(classes.has("visible")).toBe(true);
  scrollTo(200);
  expect(classes.has("visible")).toBe(false);
  for (let i = 0; i < 5; i++) pull();
  expect(classes.has("visible")).toBe(false);
});

it("ignores drags while a dialog is open", () => {
  const { pull, classes, element, documentTarget } = setup(false);
  initScrollSecret(element);
  pull();
  pull();
  pull(0); // the tap that opens it
  documentTarget.querySelector = () => ({});
  for (let i = 0; i < 5; i++) pull();
  expect(classes.has("visible")).toBe(false);
});

it("ignores the wheel on touch screens", () => {
  const { wheel, classes, element } = setup(false);
  initScrollSecret(element);
  for (let i = 0; i < 8; i++) wheel();
  expect(classes.has("visible")).toBe(false);
});
