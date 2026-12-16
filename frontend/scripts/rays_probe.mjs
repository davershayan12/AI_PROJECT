/**
 * Isolate the god-ray shader: does it produce any light at all?
 *
 * Renders the fan shader alone on a full-screen quad in a throwaway page, with the
 * same uniforms the scene uses, and reports the brightest pixel. If this comes back
 * black, the bug is in the shader; if it is bright, the bug is placement or draw order.
 *
 * Run:  RR_CHROME=<chrome> node scripts/rays_probe.mjs
 */

import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

const source = readFileSync('src/cinematic/scenes/moon/GodRays.ts', 'utf8')
const vertex = source.match(/const RAY_VERTEX = \/\* glsl \*\/ `([\s\S]*?)`/)[1]
const fragment = source.match(/const RAY_FRAGMENT = \/\* glsl \*\/ `([\s\S]*?)`/)[1]

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage()

const result = await page.evaluate(
  async ({ vertexSource, fragmentSource }) => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    document.body.appendChild(canvas)
    const gl = canvas.getContext('webgl2')
    if (!gl) return { error: 'no webgl2' }

    const compile = (type, text) => {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        return { error: gl.getShaderInfoLog(shader) }
      }
      return shader
    }

    const prelude = `attribute vec3 position; attribute vec2 uv;
uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`
    const vs = compile(gl.VERTEX_SHADER, prelude + '\n' + vertexSource)
    const fs = compile(gl.FRAGMENT_SHADER, fragmentSource)
    if (vs.error) return { stage: 'vertex', error: vs.error }
    if (fs.error) return { stage: 'fragment', error: fs.error }

    const program = gl.createProgram()
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      return { stage: 'link', error: gl.getProgramInfoLog(program) }
    }
    gl.useProgram(program)

    // A full-screen quad in clip space.
    // Full-screen quad: positions in clip space, uvs in 0..1.
    const quad = new Float32Array([-1, -1, 0, 0, 0, 3, -1, 0, 2, 0, -1, 3, 0, 0, 2])
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW)
    const posLoc = gl.getAttribLocation(program, 'position')
    gl.enableVertexAttribArray(posLoc)
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 20, 0)
    const uvLoc = gl.getAttribLocation(program, 'uv')
    if (uvLoc >= 0) {
      gl.enableVertexAttribArray(uvLoc)
      gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 20, 12)
    }
    // Identity matrices: the quad is already in clip space.
    const identity = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'modelViewMatrix'), false, identity)
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'projectionMatrix'), false, identity)

    gl.uniform3f(gl.getUniformLocation(program, 'uColor'), 0.87, 0.88, 0.91)
    gl.uniform1f(gl.getUniformLocation(program, 'uTime'), 1.0)
    gl.uniform1f(gl.getUniformLocation(program, 'uStrength'), 0.5)
    gl.uniform1f(gl.getUniformLocation(program, 'uRays'), 26)

    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    const pixels = new Uint8Array(256 * 256 * 4)
    gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    let max = 0
    let lit = 0
    for (let i = 0; i < pixels.length; i += 4) {
      const value = Math.max(pixels[i], pixels[i + 1], pixels[i + 2])
      if (value > max) max = value
      if (value > 8) lit += 1
    }
    return { maxChannel: max, litFraction: Number((lit / (256 * 256)).toFixed(4)) }
  },
  { vertexSource: vertex, fragmentSource: fragment },
)

console.log(JSON.stringify(result, null, 1))
await browser.close()
