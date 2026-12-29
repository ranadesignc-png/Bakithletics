import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../utils/device';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'inline' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleOpen = () => {
    if (isInstallable) {
      install();
    } else {
      setShowIOSGuide(true);
    }
  };

  // En mode carte (affiché uniquement sur iOS ou lorsque l'installation est proposable)
  if (variant === 'card') {
    if (!isIOS && !isInstallable) {
      return null;
    }

    return (
      <>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#111216] border border-zinc-800/80 p-5">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-red-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-lg font-semibold text-white">
                Installer sur votre iPhone 16
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                Accès plein écran hors-ligne depuis l’écran d’accueil, avec maintien de l’écran allumé pendant vos séances.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpen}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-zinc-800 hover:bg-red-600 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isInstallable ? <Download className="w-4 h-4" aria-hidden="true" /> : <Share className="w-4 h-4" aria-hidden="true" />}
            {isInstallable ? 'Installer l’app' : 'Comment installer'}
          </button>
        </div>

        {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isInstallable ? <Download className="w-3.5 h-3.5 text-red-400" aria-hidden="true" /> : <Smartphone className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />}
        {isInstallable ? 'Installer l’app' : 'Guide iPhone 16'}
      </button>

      {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}
    </>
  );
};

const IOSInstallModal: React.FC<{ onClose: () => void }> = ({ onClose }) =>
  createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#111216] border border-zinc-800 rounded-2xl p-6 space-y-5 anim-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ios-install-title" className="font-display text-2xl font-bold text-white">
              Ajouter à l’écran d’accueil
            </h2>
            <p className="text-xs text-zinc-400 mt-1">Sur iPhone 16 avec Safari</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer shrink-0"
            aria-label="Fermer le guide d’installation"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <ol className="space-y-3 text-sm text-zinc-200 leading-relaxed">
          <li className="flex gap-3">
            <span className="font-mono-num text-xs font-semibold text-red-400 mt-1 shrink-0">1.</span>
            <span>Ouvrez cette page dans <strong>Safari</strong> sur votre iPhone 16.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono-num text-xs font-semibold text-red-400 mt-1 shrink-0">2.</span>
            <span>Touchez l’icône <strong>Partager</strong> (carré avec une flèche vers le haut) en bas de Safari.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono-num text-xs font-semibold text-red-400 mt-1 shrink-0">3.</span>
            <span>Descendez et sélectionnez <strong>Sur l’écran d’accueil</strong>, puis touchez <strong>Ajouter</strong>.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono-num text-xs font-semibold text-red-400 mt-1 shrink-0">4.</span>
            <span>Lancez ensuite <strong>Baki Dojo</strong> depuis l’icône : toutes les images et séances fonctionnent même hors-ligne.</span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[46px] rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white cursor-pointer"
        >
          Compris
        </button>
      </div>
    </div>,
    document.body
  );
