// The Sleeping Giant Studios logo as the game shows it, made from the studio's own film: node tools/assets/logo.mjs
// Its picture came on a murky grey with grain in it (some 25 of 255, where the 5 Peaks logo before it and the intro film
// after it stand on black), and our first copy was squeezed to a fifteenth of its size; its sound was nearly all under
// 100 Hz, which small speakers hardly play, with a start at -30 LUFS (the user, 20 Dec: sharper, a darker background, louder).
//   picture: the grain smoothed, the grey taken down to black on a soft toe (the red's glow and the sparks stay), drawn
//   larger (1440p) and its edges sharpened, kept at a high quality; a light dither, so the glow doesn't band
//   sound: the quiet start and end lifted, the rumble eased and given overtones a small speaker can play, the rest
//   brought up, then all of it levelled and limited
import { execFileSync } from 'node:child_process';
const IN = process.argv[2] || 'incoming assets/video/studios/Sleeping_Giant_Studios_Intro.mp4', OUT = process.argv[3] || 'assets/video/pack/studio-sleeping-giant-2.mp4';
// (how much of a pixel is kept, by its brightest channel M, all three alike, so the studio's red stays its red: nothing under
// 0.115, all of it from 0.75 up)
const M = 'max(max(r(X,Y),g(X,Y)),b(X,Y))/1023', K = `pow(clip((${M}-0.115)/0.635,0,1),0.62)`;
// (its file doesn't say so, but its colours were written the old way, bt601, which a browser reads as bt709, turning the
// crimson orange: read as they were written, and the copy says what it is)
const V = ['scale=in_color_matrix=bt601:in_range=tv,format=gbrp10le', 'hqdn3d=3:3:8:8', `geq=${['r', 'g', 'b'].map((c) => `${c}='${c}(X,Y)*${K}'`).join(':')}`, 'scale=2560:1440:flags=lanczos', 'unsharp=5:5:0.45:3:3:0',
  'noise=alls=2:allf=t', 'scale=out_color_matrix=bt709:out_range=tv:sws_dither=ed,format=yuv420p', 'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709'].join(',');
const A = ["highpass=f=34,volume='if(lt(t,2.2),0.7,if(lt(t,2.85),0.7+0.3*(t-2.2)/0.65,if(lt(t,5.4),1,min(1+(t-5.4)*0.6,2))))':eval=frame,asplit=3[a][b][c]",
  '[a]lowpass=f=130,volume=0.5[low]', "[b]lowpass=f=160,volume=5,asoftclip=type=tanh:oversample=4,highpass=f=130,lowpass=f=1400,volume=0.42[over]", '[c]highpass=f=180,volume=3.6,highshelf=f=2500:g=5[top]',
  '[low][over][top]amix=inputs=3:normalize=0,acompressor=threshold=0.12:ratio=2.6:attack=12:release=220:makeup=1.6,volume=1.5,alimiter=limit=0.84:level=0:attack=4:release=80,afade=t=out:st=7.55:d=0.45'].join(';');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', IN, '-filter_complex', `[0:v]${V}[v];[0:a]${A}[s]`, '-map', '[v]', '-map', '[s]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-tune', 'animation', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
