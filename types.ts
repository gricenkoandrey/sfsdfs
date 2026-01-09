export interface Point {
  x: number;
  y: number;
}

export enum InteractionMode {
  ATTRACT = 'ATTRACT',
  REPULSE = 'REPULSE',
  IDLE = 'IDLE',
}

export interface InteractionState {
  position: Point;
  mode: InteractionMode;
  isActive: boolean;
}

export interface ParticleConfig {
  color: string;
  count: number;
}
