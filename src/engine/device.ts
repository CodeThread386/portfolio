/* What this machine can take. ?4k holds the live well at full 4K, ?lite holds the pictures. */
const asked = new URLSearchParams(location.search);
export const forced = asked.has('4k');
export const coarse = matchMedia('(pointer:coarse)').matches;

/* a graphics chip that draws WebGL itself; browsers without one either refuse or fake it on the processor */
function hasGpu() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info'),
      name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

const nav = navigator as Navigator & { deviceMemory?: number; brave?: unknown; connection?: { saveData?: boolean } };
/* Brave makes this number up, a different one for every visit, so what it says is not believed */
const memory = nav.brave ? 8 : (nav.deviceMemory ?? 8);
/* no graphics chip, or 2 GB of memory or less: pictures only, and Three.js is never downloaded */
export const weak = !forced && (asked.has('lite') || memory <= 2 || !!nav.connection?.saveData || !hasGpu());
/* a phone, or a computer without much memory to spare */
export const modest = coarse || memory <= 4;
