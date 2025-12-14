/*
audioNodePool.mjs - <short description TODO>
Copyright (C) 2022 Strudel contributors - see <https://codeberg.org/uzu/strudel/src/branch/main/packages/superdough/superdough.mjs>
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/
export class AudioNodePool {
  static KEY = Symbol('audioNodePoolKey');
  static pools = new Map();
  static createPool(key, factory) {
    AudioNodePool.pools.set(key, { buckets: new Map(), factory: factory });
  }
  static acquire(key, partition, args) {
    const pool = AudioNodePool.pools.get(key);
    if (pool == null) return null;
    let bucket = pool.buckets.get(partition);
    if (bucket == null) {
      bucket = { items: [], poolHit: 0, poolMiss: 0, poolMax: 0, acquireCount: 0, releaseCount: 0 };
      pool.buckets.set(partition, bucket);
    }
    let node;
    bucket.acquireCount += 1;
    const items = bucket.items;
    while (items.length) {
      const ref = items.pop();
      node = ref?.deref();
      if (node != null && (node.validUntil == null || node.context.currentTime <= node.validUntil)) break;
    }
    if (node == null || (node.validUntil != null && node.context.currentTime > node.validUntil)) {
      bucket.poolMiss += 1;
      node = pool.factory.create(args);
    } else {
      bucket.poolHit += 1;
    }
    node[AudioNodePool.KEY] = key;

    const paramMap = new Map();
    if (node instanceof AudioWorkletNode) {
      for (const [name, param] of node.parameters.entries()) {
        paramMap.set(name, param);
      }
    } else {
      for (const name of Object.getOwnPropertyNames(Object.getPrototypeOf(node))) {
        const value = node[name];
        if (value instanceof AudioParam) {
          paramMap.set(name, value);
        }
      }
    }
    const now = node.context.currentTime;
    const { params } = args;
    paramMap.forEach((param, name) => {
      param.cancelScheduledValues(now);
      // Set values from `params` or restore defaults
      const target = params[name] !== undefined ? params[name] : param.defaultValue;
      param.setValueAtTime(target, now);
    });

    return node;
  }
  static release(key, partition, node) {
    const pool = AudioNodePool.pools.get(key);
    if (pool == null) return null;
    pool.factory.release(node);
    const bucket = pool.buckets.get(partition);
    const items = bucket.items;
    items.push(new WeakRef(node));
    bucket.releaseCount += 1;
    bucket.poolMax = Math.max(bucket.poolMax, items.length);
  }
}
