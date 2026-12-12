# Pulse

Nightfall is the homepage moon interaction. Keep Pulse in mind for a separate interaction that sends a signal across the sky.

The original **Pulse** sends a violet ring out from the point of interaction. Stars brighten, move out of the way, and settle back in place. Three variations were prototyped.

- **Echo** lets bright stars send out smaller ripples as the wave reaches them.
- **Trace** draws temporary constellations between nearby stars.
- **Relay** adds a delayed amber reply from the orbiting satellite and switches the moon between day and night.

## Try it again

Commit `ff9044b43047a5f582d2af1102437ae3bd716d19` contains the working prototypes. Run that revision with `bun run dev`, open `/?moon=pulse`, and click the moon. The development switcher also includes Echo, Trace, and Relay.

For a future implementation, start with `src/lib/moon-wave.ts` at that commit. The trigger lives in `src/lib/moon-effects.ts`. The drawing hooks in `src/lib/starfield.ts` use the existing animation loop and calculate temporary offsets without changing the stars’ stored positions. Keep the reduced-motion fallback and clear active waves on navigation.
