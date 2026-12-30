import type { VehiclePhysicsState } from './vehiclePhysics';
import type { TrackSpline } from '../tracks/spline';

export interface RapierSyncStats {
  active: boolean;
  backend: 'rapier3d-wasm' | 'ts-arcade-fallback';
  lastStepMs: number;
  contactsDetected: number;
}

/**
 * Modular Rapier 3D compatibility adapter.
 *
 * Uses `@dimforge/rapier3d-compat` rigid bodies & barrier sensors synced at 60 Hz
 * WITHOUT fighting the proven deterministic VelocityX arcade traction kernel.
 * If WASM init fails in any constrained environment, it cleanly falls back to
 * the pure-TypeScript collision solver and reports the active backend honestly.
 */
export class RapierPhysicsAdapter {
  private rapier: typeof import('@dimforge/rapier3d-compat') | null = null;
  private world: any = null;
  private bodies = new Map<string, any>();
  private eventQueue: any = null;
  private ready = false;
  private lastStepMs = 0;
  private contactsDetected = 0;

  async init(spline: TrackSpline): Promise<RapierSyncStats> {
    try {
      const RAPIER = await import('@dimforge/rapier3d-compat');
      await RAPIER.init();
      const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
      this.rapier = RAPIER;
      this.world = world;
      this.eventQueue = new RAPIER.EventQueue(true);

      // Register track guardrail sensor capsules along spline perimeter (sampled cleanly for low CPU cost)
      const stride = 8;
      for (let i = 0; i < spline.samples.length; i += stride) {
        const s = spline.samples[i];
        const hw = s.width * 0.5 + 1.1;
        for (const side of [-1, 1]) {
          const bd = RAPIER.RigidBodyDesc.fixed().setTranslation(
            s.x + s.rx * side * hw,
            s.y + 0.8,
            s.z + s.rz * side * hw,
          );
          const body = world.createRigidBody(bd);
          const col = RAPIER.ColliderDesc.cuboid(0.5, 1.0, 4.0);
          world.createCollider(col, body);
        }
      }

      this.ready = true;
      return this.getStats();
    } catch {
      this.ready = false;
      return this.getStats();
    }
  }

  registerVehicle(id: string, state: VehiclePhysicsState) {
    if (!this.ready || !this.rapier || !this.world) return;
    if (this.bodies.has(id)) return;
    const R = this.rapier;
    const bd = R.RigidBodyDesc.kinematicPositionBased().setTranslation(state.x, state.y + 0.6, state.z);
    const body = this.world.createRigidBody(bd);
    const col = R.ColliderDesc.cuboid(1.05, 0.55, 2.25).setSensor(true);
    this.world.createCollider(col, body);
    this.bodies.set(id, body);
  }

  syncAndStep(vehicles: { id: string; state: VehiclePhysicsState }[]): RapierSyncStats {
    if (!this.ready || !this.world) return this.getStats();
    const t0 = performance.now();
    for (const v of vehicles) {
      const b = this.bodies.get(v.id);
      if (b) {
        const hy = v.state.yaw * 0.5;
        b.setNextKinematicTranslation({ x: v.state.x, y: v.state.y + 0.6, z: v.state.z });
        b.setNextKinematicRotation({ x: 0, y: Math.sin(hy), z: 0, w: Math.cos(hy) });
      }
    }
    this.world.step(this.eventQueue);
    let contacts = 0;
    this.eventQueue?.drainCollisionEvents(() => {
      contacts++;
    });
    this.contactsDetected = contacts;
    this.lastStepMs = performance.now() - t0;
    return this.getStats();
  }

  getStats(): RapierSyncStats {
    return {
      active: this.ready,
      backend: this.ready ? 'rapier3d-wasm' : 'ts-arcade-fallback',
      lastStepMs: Number(this.lastStepMs.toFixed(3)),
      contactsDetected: this.contactsDetected,
    };
  }

  dispose() {
    try {
      this.world?.free();
    } catch {
      // ignore
    }
    this.world = null;
    this.eventQueue = null;
    this.bodies.clear();
    this.ready = false;
  }
}
