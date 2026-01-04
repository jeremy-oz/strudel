// noinspection JSUnusedGlobalSymbols

import { Fraction, FractionInput } from 'fraction.js';

declare global {
  interface ObjectConstructor {
    entries<T extends Record<string, any>>(o: T): [keyof T, T[keyof T]][];
  }
}

export type Maybe<T> = T extends undefined ? undefined : T;
export type Value = unknown;
export type Comparable<T> = {
  compare: (other: T) => number;
  ne: (other: T) => boolean;
};

export type { FractionInput };

export type PlayableNoteObject = {
  note?: string;
  n?: string;
  value?: string | number;
};

export type ObjectEntriesFn<T extends Record<string, any>, R> = <K extends keyof T>(
  value: T[K],
  key: K,
  index: number,
) => R;
export type ArrayMapFn<T, R> = (value: T, index: number, array: T[]) => R;

declare module 'fraction.js' {
  interface Fraction {
    /**
     * Returns the start of the cycle.
     */
    sam(): Fraction;

    /**
     * Returns the start of the next cycle.
     */
    nextSam(): Fraction;

    /**
     * Returns a TimeSpan representing the beginning and end of the Time value's cycle.
     */
    wholeCycle(): TimeSpan;

    /**
     * The position of a time value relative to the start of its cycle.
     */
    cyclePos(): Fraction;

    eq(other: FractionInput): boolean;

    ne(other: FractionInput): boolean;

    max(other: FractionInput): Fraction;

    maximum(...others: FractionInput[]): Fraction;

    min(other: FractionInput): Fraction;

    mulmaybe<T extends FractionInput | undefined>(other: T): Maybe<T>;

    divmaybe<T extends FractionInput | undefined>(other: T): Maybe<T>;

    addmaybe<T extends FractionInput | undefined>(other: T): Maybe<T>;

    submaybe<T extends FractionInput | undefined>(other: T): Maybe<T>;

    show(excludeWhole?: boolean): string;

    or(other: FractionInput): Fraction;
  }
}

export interface TimeSpan {
  begin: Fraction;
  end: Fraction;
  readonly spanCycles: TimeSpan[];
  readonly duration: Fraction;

  cycleArc(): TimeSpan;

  withTime(func: (time: Fraction) => Fraction): TimeSpan;

  withEnd(func: (time: Fraction) => Fraction): TimeSpan;

  withCycle(func: (time: Fraction) => Fraction): TimeSpan;

  intersection(other: TimeSpan): TimeSpan | undefined;

  intersection_e(other: TimeSpan): TimeSpan;

  midpoint(): Fraction;

  equals(other: TimeSpan): boolean;

  show(): string;
}

export type TimedValue = {
  duration?: number;
  clip?: number;
};

export type HapLocation = { start: number; end: number };

export interface HapContext<T> {
  tags?: string[];
  locations?: HapLocation[];
  onTrigger?: (hap: Hap<T>, currentTime: number, cps: number, targetTime: number) => void;
  dominantTrigger?: boolean;
  [key: string]: unknown;
}

export interface Hap<T> {
  whole: TimeSpan | undefined;
  part: TimeSpan;
  value: T;
  context: HapContext<T>;
  stateful: boolean;

  readonly duration: Fraction;
  readonly endClipped: Fraction;

  isActive(currentTime: Fraction): boolean;
  isInPast(currentTime: Fraction): boolean;
  isInNearPast(margin: number, currentTime: Fraction): boolean;
  isInFuture(currentTime: Fraction): boolean;
  isInNearFuture(margin: number, currentTime: Fraction): boolean;
  isWithinTime(min: Fraction, max: Fraction): boolean;

  wholeOrPart(): TimeSpan;

  withSpan(func: (span: TimeSpan) => TimeSpan): Hap<T>;
  withValue<U>(func: (value: T) => U): Hap<U>;

  hasOnset(): boolean;
  hasTag(tag: string): boolean;

  resolveState<S>(state: S): [S, Hap<T>];

  spanEquals<Other>(other: Hap<Other>): boolean;
  equals<Other>(other: Hap<Other>): boolean;

  show(compact?: boolean): string;
  showWhole(compact?: boolean): string;

  combineContext<Other>(other: Hap<Other>): HapContext<T>;
  setContext<Other>(context: HapContext<Other>): Hap<Other>;

  ensureObjectValue(): void;
}

export interface State {
  span: TimeSpan;
  controls: Record<string, any>;

  setSpan(span: TimeSpan): State;

  withSpan(func: (span: TimeSpan) => TimeSpan): State;

  setControls(controls: Record<string, any>): State;
}

export type QueryFunction<T = Value> = (state: State) => Hap<T>[];
