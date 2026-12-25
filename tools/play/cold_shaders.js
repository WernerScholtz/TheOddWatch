/**
 * Makes every shader a new one to the browser and to the driver, as it is for somebody who opens the game for the first
 * time. Both keep what they compiled, so without this a second run never shows a wait for shaders.
 *
 *   node tools/shoot.mjs --before tools/play/cold_shaders.js ... --script tools/play/hitch_check.js
 */
(() => {
  const nonce = 1000 + Math.floor(Math.random() * 1e6);
  const P = WebGL2RenderingContext.prototype;
  const set = P.shaderSource;
  P.shaderSource = function (shader, source) {
    const old = !source.includes('#version 300 es') && this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER;
    if (old) return set.call(this, shader, source);
    const never = this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER ? `if ( gl_VertexID < -${nonce} ) return;` : `if ( gl_FragCoord.x < -${nonce}.0 ) return;`;
    set.call(this, shader, source.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (m) => `${m} ${never}`));
  };
})();
