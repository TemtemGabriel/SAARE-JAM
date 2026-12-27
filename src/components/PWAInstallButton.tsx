import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './ui/Modal';

export const PWAInstallButton: React.FC<{ onNotify?: (message: string) => void }> = ({
  onNotify,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok && onNotify) {
        onNotify('SAARE JAM a été installé sur votre appareil');
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-[#0F766E] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
      >
        {isIOS ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        Installer l’application
      </button>

      <Modal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Installer SAARE JAM"
        size="sm"
        footer={
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
          >
            Compris
          </button>
        }
      >
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          {isIOS ? (
            <>
              <p className="font-medium text-slate-900">Sur iPhone / iPad (Safari) :</p>
              <ol className="list-decimal pl-5 space-y-2">
                <li>
                  Appuyez sur le bouton{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                    <Share className="w-3.5 h-3.5" /> Partager
                  </span>{' '}
                  en bas de Safari.
                </li>
                <li>
                  Faites défiler puis sélectionnez{' '}
                  <strong className="text-slate-900">Sur l’écran d’accueil</strong>.
                </li>
                <li>
                  Confirmez en appuyant sur <strong className="text-slate-900">Ajouter</strong>.
                </li>
              </ol>
            </>
          ) : (
            <>
              <p className="font-medium text-slate-900">Sur Android / Chrome / Ordinateur :</p>
              <ol className="list-decimal pl-5 space-y-2">
                <li>Ouvrez le menu du navigateur (icône ⋮ en haut à droite).</li>
                <li>
                  Choisissez{' '}
                  <strong className="text-slate-900">Installer l’application</strong> ou{' '}
                  <strong className="text-slate-900">Ajouter à l’écran d’accueil</strong>.
                </li>
              </ol>
            </>
          )}
        </div>
      </Modal>
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      Mode hors ligne — Certaines actions nécessitent une connexion
    </div>
  );
};
