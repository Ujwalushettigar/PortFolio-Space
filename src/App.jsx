import { useMemo } from 'react';
import SpaceScene from './components/SpaceScene';
import { useDeviceProfile } from './hooks/useDeviceProfile';
import { isWebGLAvailable } from './utils/webglSupport';

function WebGLFallback() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#03040a] p-6 text-slate-200">
      <section className="max-w-md rounded-2xl border border-cyan-400/25 bg-slate-950/80 p-8 text-center shadow-2xl backdrop-blur-md">
        <p className="text-xs font-semibold tracking-[0.24em] text-cyan-300/80 uppercase">
          Orbital Mission Control
        </p>
        <h1 className="mt-2 text-xl font-semibold text-slate-100">
          THE UJWAL EXPEDITION
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-300">
          WebGL is unavailable or disabled in your browser, so the 3D space
          expedition canvas cannot be initialized.
        </p>
        <p className="mt-3 text-xs text-slate-400">
          Please enable hardware acceleration or use a WebGL-capable browser to
          launch the interactive 3D view.
        </p>
      </section>
    </main>
  );
}

function App() {
  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const deviceProfile = useDeviceProfile();

  if (!webglSupported) {
    return <WebGLFallback />;
  }

  return (
    <main className="h-screen w-screen overflow-hidden bg-[#03040a]">
      <SpaceScene deviceProfile={deviceProfile} />
    </main>
  );
}

export default App;
