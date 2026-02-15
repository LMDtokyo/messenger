pub fn generate_avatar(fingerprint: &str, size: u32) -> Vec<u8> {
    let s = size as usize;
    let mut pixels = vec![0u8; s * s * 4];

    let h = hash_code(fingerprint);
    let (c1_r, c1_g, c1_b) = hsl_to_rgb(h % 360, 65, 55);
    let (c2_r, c2_g, c2_b) = hsl_to_rgb((h.wrapping_mul(7).wrapping_add(137)) % 360, 55, 42);
    let bg_l = 8 + (h % 5);
    let (bg_r, bg_g, bg_b) = hsl_to_rgb(h % 360, 20, bg_l);

    let grid_size = 5usize;
    let pad = (size as f64 * 0.1) as usize;
    let inner = s - pad * 2;
    let cell_size = inner / grid_size;
    let border_radius = (size as f64 * 0.08) as usize;

    fill_rounded_rect(&mut pixels, s, 0, 0, s, s, border_radius, bg_r, bg_g, bg_b);

    for row in 0..grid_size {
        for col in 0..((grid_size + 1) / 2) {
            let bit = (h >> ((row * 3 + col) % 30)) & 1;
            if bit != 0 {
                fill_cell(&mut pixels, s, pad, col, row, cell_size, 0.9, c1_r, c1_g, c1_b);
                fill_cell(&mut pixels, s, pad, grid_size - 1 - col, row, cell_size, 0.9, c1_r, c1_g, c1_b);
            }
        }
    }

    let salted = format!("{}salt", fingerprint);
    let h2 = hash_code(&salted);
    for row in 0..grid_size {
        for col in 0..((grid_size + 1) / 2) {
            let bit = (h2 >> ((row * 3 + col) % 30)) & 1;
            if bit != 0 {
                fill_cell(&mut pixels, s, pad, col, row, cell_size, 0.55, c2_r, c2_g, c2_b);
                fill_cell(&mut pixels, s, pad, grid_size - 1 - col, row, cell_size, 0.55, c2_r, c2_g, c2_b);
            }
        }
    }

    pixels
}

fn hash_code(s: &str) -> i32 {
    let mut hash: i32 = 0;
    for ch in s.chars() {
        hash = hash.wrapping_shl(5).wrapping_sub(hash).wrapping_add(ch as i32);
    }
    hash.abs()
}

fn fill_cell(
    pixels: &mut [u8], stride: usize,
    pad: usize, col: usize, row: usize,
    cell_size: usize, scale: f64, r: u8, g: u8, b: u8,
) {
    let offset = ((cell_size as f64 * (1.0 - scale)) / 2.0) as usize;
    let s = (cell_size as f64 * scale) as usize;
    let corner_r = (s as f64 * 0.15) as usize;
    let x = pad + col * cell_size + offset;
    let y = pad + row * cell_size + offset;
    fill_rounded_rect(pixels, stride, x, y, s, s, corner_r, r, g, b);
}

fn fill_rounded_rect(
    pixels: &mut [u8], stride: usize,
    x: usize, y: usize, w: usize, h: usize,
    radius: usize, r: u8, g: u8, b: u8,
) {
    for dy in 0..h {
        for dx in 0..w {
            if !in_rounded_rect(dx, dy, w, h, radius) {
                continue;
            }
            let px = x + dx;
            let py = y + dy;
            if px < stride && py < stride {
                let idx = (py * stride + px) * 4;
                if idx + 3 < pixels.len() {
                    pixels[idx] = r;
                    pixels[idx + 1] = g;
                    pixels[idx + 2] = b;
                    pixels[idx + 3] = 255;
                }
            }
        }
    }
}

fn in_rounded_rect(x: usize, y: usize, w: usize, h: usize, r: usize) -> bool {
    if r == 0 { return true; }
    let (cx, cy) = if x < r && y < r {
        (r, r)
    } else if x >= w.saturating_sub(r) && y < r {
        (w.saturating_sub(r + 1), r)
    } else if x < r && y >= h.saturating_sub(r) {
        (r, h.saturating_sub(r + 1))
    } else if x >= w.saturating_sub(r) && y >= h.saturating_sub(r) {
        (w.saturating_sub(r + 1), h.saturating_sub(r + 1))
    } else {
        return true;
    };
    let dx = x as isize - cx as isize;
    let dy = y as isize - cy as isize;
    (dx * dx + dy * dy) <= (r * r) as isize
}

fn hsl_to_rgb(h: i32, s: i32, l: i32) -> (u8, u8, u8) {
    let hf = h as f64 / 360.0;
    let sf = s as f64 / 100.0;
    let lf = l as f64 / 100.0;

    if sf == 0.0 {
        let v = (lf * 255.0) as u8;
        return (v, v, v);
    }

    let q = if lf < 0.5 { lf * (1.0 + sf) } else { lf + sf - lf * sf };
    let p = 2.0 * lf - q;

    let r = hue_to_rgb(p, q, hf + 1.0 / 3.0);
    let g = hue_to_rgb(p, q, hf);
    let b = hue_to_rgb(p, q, hf - 1.0 / 3.0);

    ((r * 255.0) as u8, (g * 255.0) as u8, (b * 255.0) as u8)
}

fn hue_to_rgb(p: f64, q: f64, mut t: f64) -> f64 {
    if t < 0.0 { t += 1.0; }
    if t > 1.0 { t -= 1.0; }
    if t < 1.0 / 6.0 { return p + (q - p) * 6.0 * t; }
    if t < 0.5 { return q; }
    if t < 2.0 / 3.0 { return p + (q - p) * (2.0 / 3.0 - t) * 6.0; }
    p
}
