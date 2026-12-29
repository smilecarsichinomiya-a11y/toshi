// 背景のベルベット。灯りは指やカーソルを追う。Velvet.flat を 1 にすると、幕がほどけて卓の布になる。
const Velvet = { flat: 0, x: .32, y: .4 };
{
  const cv = document.getElementById('velvet'), gl = cv.getContext('webgl', { antialias: false, alpha: false });
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const FRAG = `precision highp float;uniform vec2 r,m;uniform float t,k;
  float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  float H(vec2 p){
    float w=n(p*vec2(1.3,.55)+3.);
    float a=p.x*7.+w*3.4+sin(p.y*.8+p.x*1.3)*.5+sin(t*.12+p.y*.7)*.06;
    float f=pow(.5+.5*sin(a),.75)+.2*sin(a*2.13+w*4.+p.y*.4);
    vec2 q=p+vec2(n(p*1.1+7.),n(p*1.1+17.))*.9;
    float c=n(q*vec2(1.5,2.1)+9.)*1.1+n(q*3.4)*.2;
    return mix(f*.17,c*.15,k);}
  void main(){
    float s=sqrt(r.x*r.y)*.62;vec2 p=(gl_FragCoord.xy-.5*r)/s,l=(m*r-.5*r)/s;float e=.012,o=H(p);
    vec3 N=normalize(vec3(o-H(p+vec2(e,0)),o-H(p+vec2(0,e)),e));
    vec3 L=vec3(l-p,.62);float d=length(L);L/=d;
    float fl=1.+.05*sin(t*7.3)*sin(t*3.1)+.04*sin(t*13.7+1.),at=fl/(1.+d*d*.62);
    float df=max(dot(N,L),0.),sh=pow(1.-N.z,1.5)*(.35+.65*df);
    vec3 c=vec3(.105,.007,.034)+vec3(.62,.025,.12)*df*df*at+vec3(.95,.2,.24)*sh*at*.42;
    c*=.86+.14*smoothstep(-.1,.2,o);
    c+=(h2(gl_FragCoord.xy+fract(t))-.5)*.022;
    gl_FragColor=vec4(c,1);}`;
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const U = n => gl.getUniformLocation(pr, n), ur = U('r'), um = U('m'), ut = U('t'), uk = U('k');
      let x = Velvet.x, y = Velvet.y, k = 0, last = 0;
      const size = () => { const q = Math.min(.6, 760 / innerWidth); cv.width = Math.ceil(innerWidth * q); cv.height = Math.ceil(innerHeight * q); gl.viewport(0, 0, cv.width, cv.height); };
      const draw = ms => {
        x += (Velvet.x - x) * .06; y += (Velvet.y - y) * .06; k += (Velvet.flat - k) * .035;
        if (still.matches) k = Velvet.flat;
        gl.uniform2f(ur, cv.width, cv.height); gl.uniform2f(um, x, 1 - y); gl.uniform1f(ut, still.matches ? 0 : ms / 1000 % 1000); gl.uniform1f(uk, k);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const loop = ms => { requestAnimationFrame(loop); if (ms - last < (still.matches ? 400 : 30)) return; last = ms; draw(ms); };
      size(); addEventListener('resize', size); requestAnimationFrame(loop);
    } else cv.remove();
  }
  addEventListener('pointermove', e => {
    if (still.matches) return;
    Velvet.x = e.clientX / innerWidth; Velvet.y = e.clientY / innerHeight;
    document.documentElement.style.setProperty('--lx', (Velvet.x * 100).toFixed(1) + '%');
  }, { passive: true });
}
