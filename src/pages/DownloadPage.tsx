import { ArrowLeft, Download, Globe, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react'
import { APK_RELEASE } from '../lib/release-info'

interface DownloadPageProps {
  onOpenWebApp: () => void
  isSignedIn: boolean
}

export function DownloadPage({ onOpenWebApp, isSignedIn }: DownloadPageProps) {
  return (
    <div className="download-shell">
      <header className="download-topbar">
        <a
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault()
            onOpenWebApp()
          }}
        >
          <span className="brand-mark">d</span>
          <span>
            daymark<span className="brand-period">.</span>
          </span>
        </a>
        <button type="button" className="secondary-button" onClick={onOpenWebApp}>
          <ArrowLeft size={14} /> {isSignedIn ? 'Back to workspace' : 'Open Web App'}
        </button>
      </header>

      <main className="download-wrap">
        <section className="download-hero">
          <p className="eyebrow">DESKTOP &amp; ANDROID RELEASES</p>
          <h1>Daymark for Android &amp; Web</h1>
          <p className="subheading">
            Plan your week, track focused minutes, and reflect on your work across desktop browsers and Android using the exact same private Supabase account.
          </p>

          <div className="download-cta-row">
            <a
              className="primary-button download-button"
              href={APK_RELEASE.downloadPath}
              download={`daymark-v${APK_RELEASE.versionName}.apk`}
            >
              <Download size={15} /> Download Android APK (v{APK_RELEASE.versionName})
            </a>
            <button type="button" className="secondary-button" onClick={onOpenWebApp}>
              <Globe size={15} /> Launch Web App
            </button>
          </div>

          <div className="release-meta-grid">
            <div className="release-meta-card">
              <span>VERSION</span>
              <strong>
                v{APK_RELEASE.versionName} (Build {APK_RELEASE.versionCode})
              </strong>
            </div>
            <div className="release-meta-card">
              <span>RELEASE DATE</span>
              <strong>{APK_RELEASE.releaseDate}</strong>
            </div>
            <div className="release-meta-card">
              <span>APK FILE SIZE</span>
              <strong>{APK_RELEASE.fileSizeLabel}</strong>
            </div>
            <div className="release-meta-card">
              <span>REQUIREMENTS</span>
              <strong>{APK_RELEASE.minAndroid}</strong>
            </div>
          </div>
        </section>

        <div className="download-info-grid">
          <section className="work-panel info-card">
            <div className="info-card-head">
              <Smartphone size={17} />
              <h2>Installation Instructions</h2>
            </div>
            <ol className="guide-list">
              <li>
                Tap <strong>Download Android APK</strong> above on your Android phone (or transfer the file to your device).
              </li>
              <li>
                Open the downloaded <code>daymark-v{APK_RELEASE.versionName}.apk</code> file from your browser or Files app.
              </li>
              <li>
                If prompted, allow your browser or file manager under{' '}
                <strong>Settings → Install unknown apps</strong>.
              </li>
              <li>
                Tap <strong>Install</strong>, open Daymark, and sign in with your existing Daymark email and password.
              </li>
            </ol>
          </section>

          <section className="work-panel info-card">
            <div className="info-card-head">
              <RefreshCw size={17} />
              <h2>Updating Future Releases</h2>
            </div>
            <ol className="guide-list">
              <li>
                Future Daymark Android releases use the same release signing certificate (package{' '}
                <code>{APK_RELEASE.packageId}</code>).
              </li>
              <li>
                Download the newer APK and install it directly over your existing Daymark installation—do not uninstall first.
              </li>
              <li>
                Your saved preferences stay intact, and your plans and daily logs remain synced in Supabase.
              </li>
            </ol>
          </section>
        </div>

        <section className="work-panel security-card">
          <div className="info-card-head">
            <ShieldCheck size={17} />
            <h2>Security &amp; Integrity</h2>
          </div>
          <p>
            Only install Daymark APKs downloaded directly from your official deployment URL. The Android build communicates exclusively over HTTPS with Supabase using the public publishable key and PostgreSQL Row Level Security—no service-role keys or admin secrets are bundled in the app.
          </p>
          {APK_RELEASE.sha256 && (
            <div className="checksum-box">
              <span>SHA-256</span>
              <code>{APK_RELEASE.sha256}</code>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
