// WebGL background renderer — runs entirely off the main thread via OffscreenCanvas
// All matrices are column-major (WebGL convention): index = col*4 + row

let gl, program, positionBuffer, normalBuffer, indexCount = 0, frameCount = 0;
let canvas;

// ── Column-major matrix math ──────────────────────────────────────────────────

function identity() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

// C = A * B  (column-major: C[j*4+i] = sum_k A[k*4+i] * B[j*4+k])
function multiply(a, b) {
  const m = new Float32Array(16);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++)
        m[j*4+i] += a[k*4+i] * b[j*4+k];
  return m;
}

function perspective(fovy, aspect, near, far) {
  const m = new Float32Array(16);
  const f = 1.0 / Math.tan(fovy / 2);
  m[0]  = f / aspect;
  m[5]  = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

function lookAt(eye, center, up) {
  const z = norm(sub(eye, center));
  const x = norm(cross(up, z));
  const y = cross(z, x);
  const m = new Float32Array(16);
  // Column-major: store each column
  m[0]=x[0]; m[1]=y[0]; m[2]=z[0];
  m[4]=x[1]; m[5]=y[1]; m[6]=z[1];
  m[8]=x[2]; m[9]=y[2]; m[10]=z[2];
  m[12]=-dot(x,eye); m[13]=-dot(y,eye); m[14]=-dot(z,eye);
  m[15]=1;
  return m;
}

// Column-major rotation matrices
// RotateZ: cols are [c,s,0,0], [-s,c,0,0], [0,0,1,0], [0,0,0,1]
function rotateZ(m, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const r = identity();
  r[0]=c; r[1]=s; r[4]=-s; r[5]=c;
  return multiply(m, r);
}

// RotateY: cols are [c,0,-s,0], [0,1,0,0], [s,0,c,0], [0,0,0,1]
function rotateY(m, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const r = identity();
  r[0]=c; r[2]=-s; r[8]=s; r[10]=c;
  return multiply(m, r);
}

// RotateX: cols are [1,0,0,0], [0,c,s,0], [0,-s,c,0], [0,0,0,1]
function rotateX(m, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const r = identity();
  r[5]=c; r[6]=s; r[9]=-s; r[10]=c;
  return multiply(m, r);
}

function scaleM(m, s) {
  const r = identity();
  r[0] = r[5] = r[10] = s;
  return multiply(m, r);
}

function sub(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function dot(a, b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function cross(a, b) {
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}
function norm(a) {
  const l = Math.sqrt(dot(a,a));
  return [a[0]/l, a[1]/l, a[2]/l];
}

// ── OBJ parser ────────────────────────────────────────────────────────────────

function parseOBJ(text) {
  const verts = [], outPos = [], outNorm = [];

  for (const line of text.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') verts.push(+p[1], +p[2], +p[3]);
    if (p[0] === 'f') {
      const vis = p.slice(1).map(tok => parseInt(tok.split('/')[0]) - 1);
      for (let i = 1; i < vis.length - 1; i++) {
        const tri = [vis[0], vis[i], vis[i+1]];
        // compute face normal
        const a = tri.map(vi => [verts[vi*3], verts[vi*3+1], verts[vi*3+2]]);
        const e1 = sub(a[1], a[0]), e2 = sub(a[2], a[0]);
        const n = norm(cross(e2, e1));
        for (const vi of tri) {
          outPos.push(verts[vi*3], verts[vi*3+1], verts[vi*3+2]);
          outNorm.push(...n);
        }
      }
    }
  }

  return {
    positions: new Float32Array(outPos),
    normals:   new Float32Array(outNorm),
  };
}

// ── WebGL setup ───────────────────────────────────────────────────────────────

function compileShader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(s));
  return s;
}

function initGL(vertSrc, fragSrc, objText) {
  program = gl.createProgram();
  gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(program);
  gl.useProgram(program);

  const { positions, normals } = parseOBJ(objText);
  indexCount = positions.length / 3;

  positionBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

  normalBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);

  gl.enable(gl.DEPTH_TEST);
}

function bindAttrib(name, buffer) {
  const loc = gl.getAttribLocation(program, name);
  if (loc < 0) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
}

const DEG = Math.PI / 180;

function render() {
  frameCount++;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(252/255, 252/255, 255/255, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  const proj = perspective(Math.PI / 3, canvas.width / canvas.height, 1, 2000);
  const view = lookAt([0, 0, 500], [0, 0, 0], [0, 1, 0]);

  // Match p5 transform order: rotateZ(180) → scale(90) → rotateWithFrameCount
  let model = identity();
  model = rotateZ(model, 180 * DEG);
  model = scaleM(model, 90.0);
  model = rotateZ(model, frameCount * 0.06 * DEG);
  model = rotateY(model, frameCount * 0.02 * DEG);
  model = rotateX(model, frameCount * 0.3  * DEG);

  const mv = multiply(view, model);

  gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uProjectionMatrix'), false, proj);
  gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uModelViewMatrix'),  false, mv);
  gl.uniform3fv(gl.getUniformLocation(program, 'uLightPosition'), [150, 900, -200]);

  bindAttrib('aPosition', positionBuffer);
  bindAttrib('aNormal',   normalBuffer);

  gl.drawArrays(gl.TRIANGLES, 0, indexCount);

  requestAnimationFrame(render);
}

// ── Message handler ───────────────────────────────────────────────────────────

self.onmessage = async (e) => {
  if (e.data.type === 'init') {
    canvas = e.data.canvas;
    gl = canvas.getContext('webgl');

    const [vertSrc, fragSrc, objText] = await Promise.all([
      fetch('/toon.vert').then(r => r.text()),
      fetch('/toon.frag').then(r => r.text()),
      fetch('/spiky.obj').then(r => r.text()),
    ]);

    initGL(vertSrc, fragSrc, objText);
    requestAnimationFrame(render);
  }

  if (e.data.type === 'resize') {
    if (canvas) {
      canvas.width  = e.data.width;
      canvas.height = e.data.height;
    }
  }
};
