use std::fs;
use std::path::Path;

const MASTER_KEY_PES21: [u8; 64] = [
    0x90, 0x61, 0xD8, 0x66, 0x43, 0x77, 0x24, 0xF8, 0x92, 0xBA, 0xB8, 0x71, 0x21, 0xC7, 0x60, 0x63,
    0xF0, 0x91, 0x9A, 0x7D, 0xED, 0x47, 0x80, 0xDE, 0x51, 0xF5, 0xDD, 0xD1, 0x08, 0xFE, 0x32, 0x84,
    0xF5, 0x09, 0x92, 0x00, 0xB2, 0x3E, 0x88, 0x9F, 0xEB, 0x24, 0x43, 0x05, 0x58, 0x76, 0x00, 0x22,
    0x9B, 0xFE, 0xEC, 0xF6, 0x50, 0x00, 0x29, 0xD3, 0x42, 0x75, 0x50, 0xB9, 0xEC, 0xD2, 0xF6, 0x75,
];

const ENCRYPTION_HEADER_SIZE: usize = 320;
const FILE_HEADER_SIZE: usize = 208;

pub struct DecryptedSave {
    pub file_type: String,
    pub game_version: String,
    pub description: Vec<u8>,
    pub data: Vec<u8>,
}

struct HeaderInfo {
    rolling: [u8; 64],
    fh: Vec<u8>,
    data_size: usize,
    logo_size: usize,
    desc_size: usize,
}

fn read_u32_le(buf: &[u8], off: usize) -> u32 {
    u32::from_le_bytes([buf[off], buf[off + 1], buf[off + 2], buf[off + 3]])
}

fn mersenne(key_words: &[u32; 16], count: usize) -> Vec<u32> {
    let mut mt = [0u32; 624];
    mt[0] = 19650218;
    for i in 1..624 {
        mt[i] = 1812433253u32
            .wrapping_mul(mt[i - 1] ^ (mt[i - 1] >> 30))
            .wrapping_add(i as u32);
    }
    let mut i = 1usize;
    let mut j = 0usize;
    for _ in 0..624 {
        mt[i] = (mt[i] ^ (mt[i - 1] ^ (mt[i - 1] >> 30)).wrapping_mul(1664525))
            .wrapping_add(key_words[j])
            .wrapping_add(j as u32);
        i += 1;
        j += 1;
        if i >= 624 {
            mt[0] = mt[623];
            i = 1;
        }
        if j >= key_words.len() {
            j = 0;
        }
    }
    for _ in 0..623 {
        mt[i] = (mt[i] ^ (mt[i - 1] ^ (mt[i - 1] >> 30)).wrapping_mul(1566083941))
            .wrapping_sub(i as u32);
        i += 1;
        if i >= 624 {
            mt[0] = mt[623];
            i = 1;
        }
    }
    mt[0] = 0x8000_0000;

    let mut out = vec![0u32; count];
    let mut idx = 624usize;
    for slot in out.iter_mut() {
        if idx >= 624 {
            for k in 0..624 {
                let y = (mt[k] & 0x8000_0000) | (mt[(k + 1) % 624] & 0x7FFF_FFFF);
                mt[k] = mt[(k + 397) % 624] ^ (y >> 1) ^ if (y & 1) != 0 { 0x9908_B0DF } else { 0 };
            }
            idx = 0;
        }
        let mut y = mt[idx];
        idx += 1;
        y ^= y >> 11;
        y ^= (y << 7) & 0x9D2C_5680;
        y ^= (y << 15) & 0xEFC6_0000;
        y ^= y >> 18;
        *slot = y;
    }
    out
}

fn crypt_stream(key: &[u8; 64], input: &[u8]) -> Vec<u8> {
    let mut words = [0u32; 16];
    for i in 0..16 {
        words[i] = read_u32_le(key, i * 4);
    }
    let n = input.len() >> 2;
    let rem = input.len() & 3;
    let g = mersenne(&words, n + 4 + usize::from(rem != 0));
    let mut c0 = g[0];
    let mut c1 = g[1];
    let mut c2 = g[2];
    let mut c3 = g[3];
    let mut out = vec![0u8; input.len()];

    for i in 0..n {
        let c4 = g[i + 4];
        let v = c4 ^ c3 ^ c2 ^ c1 ^ c0 ^ read_u32_le(input, i * 4);
        out[i * 4..i * 4 + 4].copy_from_slice(&v.to_le_bytes());
        c0 = c1.rotate_right(15);
        c1 = c2.rotate_left(11);
        c2 = c3.rotate_left(7);
        c3 = c4.rotate_right(13);
    }

    if rem > 0 {
        let mut tail = [0u8; 4];
        tail[..rem].copy_from_slice(&input[n * 4..]);
        let v = u32::from_le_bytes(tail) ^ g[n + 4] ^ c3 ^ c2 ^ c1 ^ c0;
        let vb = v.to_le_bytes();
        out[n * 4..].copy_from_slice(&vb[..rem]);
    }
    out
}

fn xor_repeating(target: &[u8], input: &[u8]) -> [u8; 64] {
    let mut out = [0u8; 64];
    out.copy_from_slice(&target[..64]);
    for (i, &b) in input.iter().enumerate() {
        out[i & 63] ^= b;
    }
    out
}

fn xor_with_long(key: &[u8; 64], param: u32) -> [u8; 64] {
    let mut out = *key;
    for i in 0..8 {
        let off = i * 8;
        let v = read_u32_le(&out, off) ^ param;
        out[off..off + 4].copy_from_slice(&v.to_le_bytes());
    }
    out
}

fn reverse_longs(key: &[u8; 64]) -> [u8; 64] {
    let mut out = [0u8; 64];
    for i in 0..8 {
        for j in 0..8 {
            out[i * 8 + j] = key[i * 8 + (7 - j)];
        }
    }
    out
}

fn try_header(buf: &[u8], master_key: &[u8; 64]) -> Option<HeaderInfo> {
    if buf.len() < ENCRYPTION_HEADER_SIZE + FILE_HEADER_SIZE {
        return None;
    }
    let header_key = xor_repeating(&buf[256..320], &reverse_longs(master_key));
    let mut enc_header = crypt_stream(&header_key, &buf[..ENCRYPTION_HEADER_SIZE]);
    enc_header[256..320].copy_from_slice(&buf[256..320]);
    let rolling = xor_repeating(&enc_header[..64], &enc_header[64..320]);
    let fh_key = xor_with_long(&rolling, FILE_HEADER_SIZE as u32);
    let fh = crypt_stream(
        &fh_key,
        &buf[ENCRYPTION_HEADER_SIZE..ENCRYPTION_HEADER_SIZE + FILE_HEADER_SIZE],
    );

    let data_size = read_u32_le(&fh, 64) as usize;
    let logo_size = read_u32_le(&fh, 68) as usize;
    let desc_size = read_u32_le(&fh, 72) as usize;
    let serial_size = (read_u32_le(&fh, 76) as usize).checked_mul(2)?;

    let total = (ENCRYPTION_HEADER_SIZE + FILE_HEADER_SIZE)
        .checked_add(desc_size)?
        .checked_add(logo_size)?
        .checked_add(data_size)?
        .checked_add(serial_size)?;

    if total == buf.len() {
        Some(HeaderInfo {
            rolling,
            fh,
            data_size,
            logo_size,
            desc_size,
        })
    } else {
        None
    }
}

fn cstr_latin1(buf: &[u8]) -> String {
    let end = buf.iter().position(|&b| b == 0).unwrap_or(buf.len());
    buf[..end].iter().map(|&b| b as char).collect()
}

pub fn load_key_file(path: &Path) -> Result<[u8; 64], String> {
    let bytes = fs::read(path).map_err(|e| format!("Failed to read key file {:?}: {}", path, e))?;
    if bytes.len() != 64 {
        return Err(format!(
            "Invalid FL_key.bin size: expected 64 bytes, found {} bytes.",
            bytes.len()
        ));
    }
    let mut key = [0u8; 64];
    key.copy_from_slice(&bytes);
    Ok(key)
}

pub fn decrypt_save_file(save_path: &Path, extra_key: Option<&[u8; 64]>) -> Result<DecryptedSave, String> {
    let buf = fs::read(save_path).map_err(|e| format!("Failed to read save {:?}: {}", save_path, e))?;
    if buf.len() < ENCRYPTION_HEADER_SIZE + FILE_HEADER_SIZE {
        return Err("File is too small to be a PES / Football Life save.".to_string());
    }

    let mut keys: Vec<[u8; 64]> = Vec::new();
    if let Some(k) = extra_key {
        keys.push(*k);
    }
    keys.push(MASTER_KEY_PES21);

    let head = keys
        .iter()
        .find_map(|k| try_header(&buf, k))
        .ok_or_else(|| {
            "Save locked: unable to decrypt. For Football Life 2027, select your 64-byte FL_key.bin file."
                .to_string()
        })?;

    let mut p = ENCRYPTION_HEADER_SIZE + FILE_HEADER_SIZE;
    let desc = crypt_stream(&xor_with_long(&head.rolling, 0), &buf[p..p + head.desc_size]);
    p += head.desc_size;
    p += head.logo_size;
    let data = crypt_stream(&xor_with_long(&head.rolling, 2), &buf[p..p + head.data_size]);

    Ok(DecryptedSave {
        file_type: cstr_latin1(&head.fh[144..176]),
        game_version: cstr_latin1(&head.fh[176..208]),
        description: desc,
        data,
    })
}
