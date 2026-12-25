import type { ReactNode } from 'react';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const Dome = ({ x, y, r, h = r, c }: { x: number; y: number; r: number; h?: number; c: string }) => <path d={`M${x - r} ${y}A${r} ${h} 0 0 1 ${x + r} ${y}Z`} fill={c} />;
const Finial = ({ x, y }: { x: number; y: number }) => <g><path d={`M${x} ${y}v-11`} stroke="#e9a319" strokeWidth={2.5} /><path d={`M${x - 5} ${y - 22}a6.5 6.5 0 1 0 10 0a5.2 5.2 0 1 1 -10 0z`} fill="#e9a319" /></g>;
const Arch = ({ x, y, w, h, c }: { x: number; y: number; w: number; h: number; c: string }) => <path d={`M${x - w / 2} ${y}v${-(h - w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}z`} fill={c} />;
const Minaret = ({ x, top, base, c, roof, w = 11 }: { x: number; top: number; base: number; c: string; roof: string; w?: number }) => (
  <g><rect x={x - w / 2} y={top} width={w} height={base - top} fill={c} /><path d={`M${x - w / 2 - 1} ${top}L${x} ${top - 34}L${x + w / 2 + 1} ${top}Z`} fill={roof} />{[0.24, 0.5].map((k) => <rect key={k} x={x - w / 2 - 3} y={top + (base - top) * k} width={w + 6} height={5} fill={roof} />)}</g>
);
const Scene = ({ sky, ground, children, sea }: { sky: string; ground: string; sea?: string; children: ReactNode }) => <><rect width={400} height={300} fill={sky} />{sea && <rect y={222} width={400} height={78} fill={sea} />}{!sea && <rect y={256} width={400} height={44} fill={ground} />}{children}</>;

const ART: Record<string, ReactNode> = {
  'hagia-sophia': (
    <Scene sky="#f3c98b" ground="#54723f">
      <circle cx={322} cy={62} r={24} fill="#fbeccb" />
      {[56, 344].map((x) => <Minaret key={x} x={x} top={76} base={258} c="#f1e2d0" roof="#51677c" w={13} />)}
      {[100, 300].map((x) => <Minaret key={x} x={x} top={92} base={258} c="#e3cdb4" roof="#51677c" w={13} />)}
      <rect x={112} y={172} width={176} height={86} fill="#b8573f" />
      <rect x={134} y={132} width={132} height={60} fill="#c96a4e" />
      <Dome x={142} y={172} r={32} h={34} c="#6d8296" /><Dome x={258} y={172} r={32} h={34} c="#6d8296" />
      <rect x={144} y={118} width={112} height={16} fill="#e3cdb4" />
      {range(11).map((i) => <Arch key={i} x={150 + i * 10} y={133} w={5} h={12} c="#51677c" />)}
      <Dome x={200} y={118} r={56} h={48} c="#51677c" /><path d="M200 70A56 48 0 0 1 256 118H232A32 48 0 0 0 200 70Z" fill="#40566a" /><Finial x={200} y={71} />
      {range(5).map((i) => <Arch key={i} x={152 + i * 24} y={168} w={12} h={22} c="#7e3626" />)}
      {[126, 274].map((x) => <path key={x} d={`M${x - 16} 258v-92l16 -14l16 14v92z`} fill="#a34a34" />)}
      <Arch x={200} y={258} w={30} h={52} c="#5e261b" />{[164, 236].map((x) => <Arch key={x} x={x} y={258} w={18} h={34} c="#7e3626" />)}
      {range(6).map((i) => <circle key={i} cx={20 + i * 76} cy={262} r={17} fill={i % 2 ? '#456236' : '#5f8147'} />)}
    </Scene>
  ),
  'blue-mosque': (
    <Scene sky="#b9dcea" ground="#6d8c56">
      {[32, 368].map((x) => <Minaret key={x} x={x} top={94} base={258} c="#eef2f4" roof="#3f5f86" w={10} />)}
      {[78, 322].map((x) => <Minaret key={x} x={x} top={72} base={258} c="#e1e8ec" roof="#3f5f86" w={11} />)}
      {[122, 278].map((x) => <Minaret key={x} x={x} top={58} base={258} c="#eef2f4" roof="#3f5f86" w={11} />)}
      <rect x={92} y={196} width={216} height={62} fill="#d5dfe5" /><rect x={132} y={156} width={136} height={50} fill="#e6edf0" />
      {[112, 288].map((x) => <Dome key={x} x={x} y={196} r={20} h={20} c="#6f8fb3" />)}
      {[148, 252].map((x) => <Dome key={x} x={x} y={160} r={26} h={26} c="#5c7ea6" />)}
      <Dome x={200} y={164} r={42} h={34} c="#6f8fb3" /><rect x={160} y={122} width={80} height={12} fill="#eef2f4" />
      {range(8).map((i) => <Arch key={i} x={165 + i * 10} y={133} w={5} h={10} c="#3f5f86" />)}
      <Dome x={200} y={123} r={42} h={38} c="#4a6d98" /><path d="M200 85A42 38 0 0 1 242 123H222A24 38 0 0 0 200 85Z" fill="#3f5f86" /><Finial x={200} y={86} />
      {range(9).map((i) => <Arch key={i} x={108 + i * 23} y={228} w={11} h={20} c="#7f9cb8" />)}
      <Arch x={200} y={258} w={30} h={46} c="#20419a" />{[140, 260].map((x) => <Arch key={x} x={x} y={258} w={16} h={22} c="#5c7ea6" />)}
      <path d="M0 270h400v30H0z" fill="#587745" /><path d="M176 300l14-42h20l14 42z" fill="#d9d2c0" />
    </Scene>
  ),
  'galata-tower': (
    <Scene sky="#f7d9c4" ground="#c08a5a">
      <g fill="#d99b6c"><rect y={206} width={74} height={60} /><rect x={318} y={196} width={82} height={70} /></g><g fill="#c97b5b"><rect x={52} y={186} width={66} height={80} /><rect x={268} y={212} width={64} height={54} /></g>
      <g fill="#9c4a37"><path d="M-6 206L37 182L80 206Z" /><path d="M46 186L85 162L124 186Z" /><path d="M312 196L359 170L406 196Z" /><path d="M262 212L300 192L338 212Z" /></g>
      <path d="M152 268L160 116H240L248 268Z" fill="#cbb597" /><path d="M210 116H240L248 268H214Z" fill="#b39c7d" />
      <g stroke="#a68e6e" strokeWidth={1.5}>{range(9).map((i) => <path key={i} d={`M${159 - i * 0.8} ${132 + i * 16}H${241 + i * 0.8}`} />)}</g>
      {[150, 188, 226].map((y) => <Arch key={y} x={200} y={y} w={12} h={22} c="#5b4833" />)}
      <rect x={148} y={104} width={104} height={13} fill="#8d7656" /><rect x={154} y={76} width={92} height={28} fill="#d8c4a7" />{range(8).map((i) => <Arch key={i} x={162 + i * 11} y={102} w={7} h={20} c="#5b4833" />)}
      <path d="M148 78L200 14L252 78Z" fill="#4c6278" /><path d="M200 14L252 78H214Z" fill="#3b5064" /><Finial x={200} y={16} /><path d="M0 266h400v34H0z" fill="#8c6a4c" />
    </Scene>
  ),
  'maidens-tower': (
    <Scene sky="#f2b8a0" ground="" sea="#3d7f97">
      <circle cx={96} cy={196} r={30} fill="#fbe3b4" /><path d="M0 214Q60 196 130 208T280 202T400 210V224H0Z" fill="#8c7a92" /><rect y={222} width={400} height={78} fill="#3d7f97" />
      <ellipse cx={200} cy={250} rx={150} ry={22} fill="#8b8378" /><ellipse cx={200} cy={244} rx={146} ry={18} fill="#b5ab9b" />
      <rect x={100} y={206} width={200} height={38} fill="#efe5d2" /><path d="M94 206L112 188H288L306 206Z" fill="#a8523d" />{range(8).map((i) => <Arch key={i} x={116 + i * 24} y={236} w={11} h={19} c="#5a4a42" />)}
      <rect x={166} y={118} width={68} height={92} fill="#f7efe0" /><rect x={206} y={118} width={28} height={92} fill="#e2d6c0" />{[[186, 154], [214, 154], [186, 190], [214, 190]].map(([x, y]) => <Arch key={`${x}${y}`} x={x!} y={y!} w={11} h={21} c="#5a4a42" />)}
      <rect x={156} y={108} width={88} height={11} fill="#a8523d" /><rect x={180} y={76} width={40} height={32} fill="#f7efe0" />{range(3).map((i) => <Arch key={i} x={189 + i * 11} y={104} w={7} h={20} c="#e9a319" />)}<Dome x={200} y={77} r={25} h={27} c="#4c6278" /><path d="M200 50v-24" stroke="#4c6278" strokeWidth={3} />
      <g stroke="#7fb2c4" strokeWidth={3} strokeLinecap="round"><path d="M22 276h52M112 290h70M250 284h60M338 268h40" /></g>
    </Scene>
  ),
  'clock-tower': (
    <Scene sky="#a9d6e5" ground="#dbc9a8">
      <g fill="#7ba05b"><path d="M40 256V160" stroke="#8a6a45" strokeWidth={7} /><path d="M40 162q-36-14-42 14q22-18 42-14q-22-34-2-44q8 20 2 44q22-32 38-18q-22 2-38 18q32-6 38 20q-18-20-38-20z" /></g>
      <g fill="#7ba05b"><path d="M362 256V176" stroke="#8a6a45" strokeWidth={7} /><path d="M362 178q-36-14-42 14q22-18 42-14q-22-34-2-44q8 20 2 44q22-32 38-18q-22 2-38 18q32-6 38 20q-18-20-38-20z" /></g>
      <path d="M128 256h144v-12H128zM138 244h124v-10H138z" fill="#cfc3ae" />
      {[96, 304].map((x) => <g key={x}><path d={`M${x - 22} 256v-10h44v10z`} fill="#cfc3ae" /><rect x={x - 13} y={222} width={26} height={24} fill="#f6f0e4" /><Arch x={x} y={246} w={12} h={18} c="#0b7a7a" /><Dome x={x} y={222} r={16} h={13} c="#8f9aa3" /></g>)}
      <rect x={150} y={154} width={100} height={80} fill="#f6f0e4" />{[170, 200, 230].map((x) => <g key={x}><Arch x={x} y={234} w={20} h={56} c="#a8523d" /><circle cx={x} cy={188} r={11} fill="#a8523d" /></g>)}<rect x={144} y={146} width={112} height={10} fill="#cfc3ae" />
      <rect x={168} y={76} width={64} height={70} fill="#fbf7ee" /><rect x={212} y={76} width={20} height={70} fill="#e8deca" /><circle cx={200} cy={98} r={18} fill="#fff" stroke="#10243e" strokeWidth={3} /><path d="M200 98V87M200 98l8 5" stroke="#10243e" strokeWidth={2.5} strokeLinecap="round" />{[182, 200, 218].map((x) => <Arch key={x} x={x} y={142} w={9} h={18} c="#a8523d" />)}
      <rect x={162} y={68} width={76} height={9} fill="#cfc3ae" /><rect x={182} y={44} width={36} height={24} fill="#fbf7ee" />{[191, 209].map((x) => <Arch key={x} x={x} y={67} w={9} h={17} c="#a8523d" />)}<Dome x={200} y={45} r={21} h={19} c="#8f9aa3" /><Finial x={200} y={27} />
    </Scene>
  ),
  ephesus: (
    <Scene sky="#a7cfe6" ground="#d8c39a">
      <path d="M0 214Q70 172 150 200T300 186T400 204V256H0Z" fill="#8aa06a" />
      <g fill="#e6d7b8"><rect x={64} y={128} width={272} height={112} /><rect x={78} y={58} width={244} height={70} /></g><g fill="#c9b48b"><path d="M52 256h296v-7H52zM60 249h280v-7H60z" /></g>
      {[122, 200, 278].map((x) => <g key={x}><rect x={x - 17} y={162} width={34} height={78} fill="#5e4a33" /><rect x={x - 13} y={74} width={26} height={44} fill="#a7cfe6" /></g>)}
      {[160, 240].map((x) => <g key={x}><Arch x={x} y={222} w={17} h={42} c="#8a7350" /><circle cx={x} cy={189} r={4.5} fill="#f8f0de" /><path d={`M${x - 6} 220l3-26h6l3 26z`} fill="#f8f0de" /></g>)}{[86, 314].map((x) => <g key={x}><Arch x={x} y={222} w={17} h={42} c="#8a7350" /><circle cx={x} cy={189} r={4.5} fill="#f8f0de" /><path d={`M${x - 6} 220l3-26h6l3 26z`} fill="#f8f0de" /></g>)}
      <g fill="#fbf5e6">{[72, 99, 145, 175, 225, 255, 301, 328].map((x) => <g key={x}><rect x={x - 4.5} y={148} width={9} height={92} /><rect x={x - 7.5} y={142} width={15} height={7} /></g>)}{[100, 145, 175, 225, 255, 300].map((x) => <g key={x}><rect x={x - 4} y={70} width={8} height={52} /><rect x={x - 7} y={64} width={14} height={7} /></g>)}</g>
      <rect x={56} y={126} width={288} height={14} fill="#c9b48b" /><rect x={70} y={52} width={260} height={11} fill="#c9b48b" /><path d="M132 52L160 34L188 52Z" fill="#c9b48b" /><path d="M212 52L240 34L268 52Z" fill="#c9b48b" /><path d="M176 52a24 20 0 0 1 48 0z" fill="#d8c39a" />
    </Scene>
  ),
};

export const LandmarkArt = ({ id, className = '' }: { id: string; className?: string }) => <svg viewBox="0 0 400 300" aria-hidden className={className} preserveAspectRatio="xMidYMid slice">{ART[id]}</svg>;
