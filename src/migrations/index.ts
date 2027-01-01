import * as migration_20270101_171021_initial from './20270101_171021_initial';

export const migrations = [
  {
    up: migration_20270101_171021_initial.up,
    down: migration_20270101_171021_initial.down,
    name: '20270101_171021_initial'
  },
];
