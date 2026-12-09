import { useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';
import { BRAND } from '../config/brand';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Button, Modal } from './ui';

export default function PWAInstallButton({ variant = 'button', className = '' }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <Button
        variant="primary"
        size="sm"
        onClick={install}
        leftIcon={<Download className="w-4 h-4 shrink-0" aria-hidden="true" />}
        className={`whitespace-nowrap ${className}`}
      >
        <span>{variant === 'compact' ? 'Install' : 'Install App'}</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowIOSModal(true)}
          leftIcon={<Smartphone className="w-4 h-4 shrink-0 text-[#C084FC]" aria-hidden="true" />}
          className={`whitespace-nowrap ${className}`}
        >
          <span>Add to Home Screen</span>
        </Button>

        <Modal
          isOpen={showIOSModal}
          onClose={() => setShowIOSModal(false)}
          title="Install on iPhone / iPad"
          maxWidth="max-w-sm"
          footer={
            <Button fullWidth onClick={() => setShowIOSModal(false)}>
              Got it
            </Button>
          }
        >
          <ol className="space-y-3 text-sm text-[#F5F0FF]/80">
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[#C084FC]">1.</span>
              <span>
                Tap the{' '}
                <Share className="w-4 h-4 inline mx-0.5 text-[#C084FC]" aria-hidden="true" />{' '}
                <strong className="text-[#F5F0FF]">Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[#C084FC]">2.</span>
              <span>
                Scroll down and choose{' '}
                <strong className="text-[#F5F0FF]">Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[#C084FC]">3.</span>
              <span>
                Open {BRAND.name} from your Home Screen to receive push alerts (iOS 16.4+).
              </span>
            </li>
          </ol>
        </Modal>
      </>
    );
  }

  return null;
}
