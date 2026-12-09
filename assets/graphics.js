(() => {
  const tau = Math.PI * 2;
  const materialColors = {
    mark: "#BCC0C8",
    ring: "#737783",
    prong: "#A3A6AF",
    point: "#CDD0D7",
  };

  function path(ctx, points, close = true) {
    ctx.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (close) ctx.closePath();
  }

  function line(ctx, x1, y1, x2, y2) {
    path(ctx, [[x1, y1], [x2, y2]], false);
    ctx.stroke();
  }

  function circle(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
  }

  function resize(canvas) {
    const { width, height } = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * pixelRatio));
    canvas.height = Math.max(1, Math.round(height * pixelRatio));
    return { width, height, pixelRatio };
  }

  const mShape = [
    [-127, 31], [-127, -69], [-103, -92], [-62, -51], [-21, -95],
    [3, -73], [3, 6], [-22, 28], [-22, -39], [-62, -2],
    [-102, -42], [-102, 9],
  ];

  const hShape = [
    [16, 104], [16, 16], [39, -8], [39, 37], [90, 21], [90, 0],
    [115, -25], [115, 79], [90, 102], [90, 49], [39, 65], [39, 81],
  ];

  const punctuation = [[12, -12], [19, -5], [12, 2], [5, -5]];
  const shear = (points) => points.map(([x, y]) => [x - y * .17, y]);

  const facets = [
    {
      points: shear([[-133, -63], [-103, -92], [-62, -51], [-66, -34], [-104, -69], [-129, -46]]),
      fill: "#F3F4F638",
    },
    {
      points: shear([[-62, -51], [-21, -95], [3, -73], [-18, -71], [-62, -2], [-75, -12]]),
      fill: "#F3F4F62B",
    },
    {
      points: shear([[22, 42], [90, 21], [115, -25], [128, -22], [89, 35], [24, 56]]),
      fill: "#F3F4F649",
    },
    {
      points: shear([[-131, -41], [-106, -53], [-104, 25], [-128, 38]]),
      fill: "#16161A58",
    },
    {
      points: shear([[12, 80], [39, 62], [94, 43], [116, 19], [126, 110], [9, 111]]),
      fill: "#26262C49",
    },
  ];

  const seams = [
    shear([[-111, -64], [-62, -16], [-20, -59]]),
    shear([[41, 49], [103, 30], [103, 13]]),
  ];

  function signedArea(outline) {
    return outline.reduce((area, [x, y], i) => {
      const [nextX, nextY] = outline[(i + 1) % outline.length];
      return area + x * nextY - y * nextX;
    }, 0);
  }

  function insetOutline(outline, amount) {
    return outline.map(([x, y], i) => {
      const [previousX, previousY] = outline[(i + outline.length - 1) % outline.length];
      const [nextX, nextY] = outline[(i + 1) % outline.length];
      const previousLength = Math.hypot(x - previousX, y - previousY);
      const nextLength = Math.hypot(nextX - x, nextY - y);
      const a = [(previousY - y) / previousLength, (x - previousX) / previousLength];
      const b = [(y - nextY) / nextLength, (nextX - x) / nextLength];
      const denominator = Math.max(.38, 1 + a[0] * b[0] + a[1] * b[1]);

      return [
        x + amount * (a[0] + b[0]) / denominator,
        y + amount * (a[1] + b[1]) / denominator,
      ];
    });
  }

  function faceNormal([a, b, c]) {
    const [ux, uy, uz] = b.map((component, i) => component - a[i]);
    const [vx, vy, vz] = c.map((component, i) => component - a[i]);
    const cross = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...cross);
    return cross.map((component) => component / length);
  }

  function buildMonogram() {
    const faces = [];

    function extrude(shape, thickness, bevel, material) {
      const outline = signedArea(shape) > 0 ? shape : [...shape].reverse();
      const inset = insetOutline(outline, bevel);
      const half = thickness / 2;
      const atDepth = (points, z) => points.map(([x, y]) => [x, y, z]);
      const rims = [
        atDepth(inset, half),
        atDepth(outline, half - bevel),
        atDepth(outline, bevel - half),
        atDepth(inset, -half),
      ];

      faces.push({ points: rims[0], normal: [0, 0, 1], material, part: "cap", z: half });
      faces.push({ points: [...rims[3]].reverse(), normal: [0, 0, -1], material, part: "cap", z: -half });

      for (let band = 0; band < rims.length - 1; band++) {
        const from = rims[band];
        const to = rims[band + 1];
        outline.forEach((_, i) => {
          const next = (i + 1) % outline.length;
          const points = [from[next], from[i], to[i], to[next]];
          faces.push({ points, normal: faceNormal(points), material, part: band === 1 ? "wall" : "bevel" });
        });
      }
    }

    extrude(shear(mShape), 29, 3, "mark");
    extrude(shear(hShape), 29, 3, "mark");
    extrude(shear(punctuation), 18, 1.4, "point");

    const prong = [[151, 0], [164, -5], [177, -5], [184, -8], [198, -8], [206, 0],
      [198, 8], [184, 8], [177, 5], [164, 5]];
    const quarter = Math.PI / 2;
    const notch = .044;
    const radial = (radius, angle) => [radius * Math.cos(angle), radius * Math.sin(angle)];

    for (let quadrant = 0; quadrant < 4; quadrant++) {
      const angle = quadrant * quarter;
      const angles = Array.from({ length: 16 }, (_, i) =>
        angle + notch + (quarter - 2 * notch) * i / 15);
      const outer = angles.map((point) => radial(176, point));
      const inner = angles.reverse().map((point) => radial(164, point));
      extrude([...outer, ...inner], 16, 1.45, "ring");

      extrude(prong.map(([x, y]) => [
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
      ]), 16, 1.5, "prong");
    }

    return faces;
  }

  function drawGuide(ctx) {
    ctx.lineWidth = .9;
    ctx.strokeStyle = "#9CA3AF46";
    circle(ctx, 0, 0, 193);
    ctx.stroke();

    for (let tick = 0; tick < 48; tick++) {
      const angle = tick * tau / 48;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const major = tick % 4 === 0;
      const inner = major ? 183 : 188;
      ctx.strokeStyle = major ? "#9CA3AF68" : "#9CA3AF35";
      line(ctx, inner * x, inner * y, 192 * x, 192 * y);
    }

    ctx.strokeStyle = "#9CA3AF36";
    line(ctx, -228, 0, -196, 0);
    line(ctx, 196, 0, 228, 0);
    line(ctx, 0, -220, 0, -196);
    line(ctx, 0, 196, 0, 220);
  }

  function drawMonogram(ctx, faces, yaw, pitch, roll) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cx = Math.cos(pitch);
    const sx = Math.sin(pitch);
    const cz = Math.cos(roll);
    const sz = Math.sin(roll);

    const rotate = ([x, y, z]) => {
      const horizontal = x * cy + z * sy;
      const fromYaw = z * cy - x * sy;
      const vertical = y * cx - fromYaw * sx;

      return [
        horizontal * cz - vertical * sz,
        horizontal * sz + vertical * cz,
        y * sx + fromYaw * cx,
      ];
    };

    const project = ([x, y, z]) => {
      const perspective = 750 / (750 - z);
      return [x * perspective, y * perspective];
    };

    const drawnFaces = [];
    for (const face of faces) {
      const vertices = face.points.map(rotate);
      const projected = vertices.map(project);
      if (signedArea(projected) <= 0) continue;

      const depth = vertices.reduce((sum, vertex) => sum + vertex[2], 0) / vertices.length;
      drawnFaces.push({ ...face, projected, depth });
    }

    drawnFaces.sort((a, b) => a.depth - b.depth);

    for (const face of drawnFaces) {
      path(ctx, face.projected);

      if (face.part === "cap") {
        ctx.fillStyle = materialColors[face.material];
        ctx.fill();

        if (face.material === "mark") {
          ctx.save();
          ctx.clip();
          const onCap = (points) => points.map(([x, y]) => project(rotate([x, y, face.z])));
          for (const facet of facets) {
            path(ctx, onCap(facet.points));
            ctx.fillStyle = facet.fill;
            ctx.fill();
          }
          ctx.lineWidth = 1.25;
          ctx.strokeStyle = "#26262C7A";
          for (const seam of seams) {
            path(ctx, onCap(seam), false);
            ctx.stroke();
          }
          ctx.restore();
        }

        continue;
      }

      const [x, y, z] = rotate(face.normal);
      const light = Math.max(0, -.50 * x - .74 * y + .44 * z);
      const luminosity = face.part === "bevel" ? 34 + 40 * light : 16 + 19 * light;
      ctx.fillStyle = ctx.strokeStyle = `hsl(232 5% ${luminosity}%)`;
      ctx.lineWidth = .55;
      ctx.fill();
      ctx.stroke();
    }
  }

  function startLogo(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const stage = canvas.closest("figure");
    const artwork = canvas.closest("button");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const faces = buildMonogram();
    let size = resize(canvas);
    let paused = reducedMotion.matches;
    let visible = true;
    let animationFrame = 0;
    let previousTime = null;
    let elapsed = 0;
    let targetX = 0;
    let targetY = 0;
    let touchX = 0;
    let touchY = 0;

    function render() {
      const { width, height, pixelRatio } = size;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const scale = Math.min(width * .95, height * .89) / 440;
      ctx.translate(width / 2, height * .51);
      ctx.scale(scale, scale);
      drawGuide(ctx);

      // Let the initials settle front-on between complete turns.
      const cycle = elapsed % 17;
      const turn = Math.max(0, Math.min(1, (cycle - 3.6) / 11.8));
      const easedTurn = turn * turn * (3 - 2 * turn);
      const yaw = -.22 + tau * easedTurn + touchX * .24;
      const pitch = -.18 + Math.sin(elapsed * .55) * .05 - touchY * .16;
      drawMonogram(ctx, faces, yaw, pitch, -.04);
    }

    function animate(time) {
      if (previousTime !== null) elapsed += Math.min((time - previousTime) / 1000, .05);
      previousTime = time;
      touchX += (targetX - touchX) * .075;
      touchY += (targetY - touchY) * .075;
      render();
      animationFrame = requestAnimationFrame(animate);
    }

    function refreshAnimation() {
      cancelAnimationFrame(animationFrame);
      previousTime = null;
      if (!paused && visible && !document.hidden) {
        animationFrame = requestAnimationFrame(animate);
      }
    }

    function setPaused(value) {
      paused = value;
      artwork.setAttribute("aria-label", paused ? "Play logo motion" : "Pause logo motion");
      refreshAnimation();
    }

    stage.addEventListener("pointermove", (event) => {
      if (paused || event.pointerType !== "mouse") return;
      const box = stage.getBoundingClientRect();
      targetX = (event.clientX - box.left) / box.width * 2 - 1;
      targetY = (event.clientY - box.top) / box.height * 2 - 1;
    });
    stage.addEventListener("pointerleave", () => {
      targetX = 0;
      targetY = 0;
    });
    artwork.addEventListener("click", () => setPaused(!paused));
    reducedMotion.addEventListener("change", (event) => {
      if (event.matches) {
        elapsed = 0;
        touchX = 0;
        touchY = 0;
        render();
      }
      setPaused(event.matches);
    });
    document.addEventListener("visibilitychange", refreshAnimation);

    new ResizeObserver(() => {
      size = resize(canvas);
      render();
    }).observe(stage);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refreshAnimation();
    }).observe(stage);

    render();
    stage.querySelector(".logo-fallback").hidden = true;
    artwork.disabled = false;
    setPaused(paused);
  }

  function dotGrid(ctx, colour) {
    ctx.fillStyle = colour;
    for (let x = 8; x < 400; x += 14) {
      for (let y = 11; y < 192; y += 14) ctx.fillRect(x, y, 1.4, 1.4);
    }
  }

  function drawNetwork(ctx) {
    dotGrid(ctx, "#9CA3AF20");

    ctx.strokeStyle = "#9CA3AF8C";
    ctx.lineWidth = 1.5;
    path(ctx, [[200, 62], [200, 90]], false);
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    path(ctx, [[200, 111], [109, 147], [291, 147]], true);
    ctx.stroke();

    const nodes = [
      { x: 200, y: 44, label: "ODL", width: 62, primary: true },
      { x: 200, y: 102, label: "R1", width: 45 },
      { x: 109, y: 148, label: "R2", width: 45 },
      { x: 291, y: 148, label: "R3", width: 45 },
    ];

    for (const { x, y, label, width, primary } of nodes) {
      ctx.fillStyle = primary ? "#26262C" : "#16161A";
      ctx.strokeStyle = primary ? "#9CA3AF" : "#747986";
      ctx.beginPath();
      ctx.roundRect(x - width / 2, y - 13, width, 26, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = primary ? "#F3F4F6" : "#BCC0C8";
      ctx.font = "13px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x, y + 1);
    }
  }

  function drawSolar(ctx) {
    dotGrid(ctx, "#9CA3AF20");
    ctx.strokeStyle = "#9CA3AF8C";
    ctx.lineWidth = 1.25;
    path(ctx, [[50, 120], [50, 69], [109, 69], [109, 120]], true);
    ctx.stroke();
    for (const x of [64, 79, 94]) line(ctx, x, 69, x, 120);
    for (const y of [82, 95, 108]) line(ctx, 50, y, 109, y);
    path(ctx, [[109, 94], [137, 94], [137, 50], [202, 50]], false);
    ctx.stroke();
    path(ctx, [[109, 111], [137, 111], [137, 141], [261, 141], [261, 109]], false);
    ctx.stroke();

    ctx.fillStyle = "#222227";
    ctx.beginPath();
    ctx.roundRect(169, 71, 66, 46, 5);
    ctx.fill();
    ctx.strokeStyle = "#9CA3AF";
    ctx.stroke();
    for (const x of [178, 190, 202, 214, 226]) {
      line(ctx, x, 71, x, 65);
      line(ctx, x, 117, x, 123);
    }
    ctx.font = "13px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#F3F4F6";
    ctx.fillText("UNO", 202, 95);
    line(ctx, 202, 50, 202, 65);

    ctx.strokeStyle = "#BCC0C8";
    ctx.lineWidth = 2;
    path(ctx, [[237, 95], [256, 95], [256, 74], [275, 74], [275, 113], [293, 113], [293, 74], [311, 74], [311, 113], [329, 113], [329, 95], [349, 95]], false);
    ctx.stroke();
  }

  const logo = document.getElementById("monogram");
  if (logo) startLogo(logo);

  const artwork = { network: drawNetwork, solar: drawSolar };
  document.querySelectorAll("[data-art]").forEach((canvas) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function renderArt() {
      const { width, height, pixelRatio } = resize(canvas);
      const scale = Math.min(width / 400, height / 192);
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.translate((width - 400 * scale) / 2, (height - 192 * scale) / 2);
      ctx.scale(scale, scale);
      artwork[canvas.dataset.art](ctx);
      canvas.nextElementSibling.hidden = true;
    }

    new ResizeObserver(renderArt).observe(canvas);
    document.fonts.ready.then(renderArt);
    renderArt();
  });
})();
