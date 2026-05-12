/* backup.js — export/import JSON + reset totale */
window.B = (function () {

  function exportToFile() {
    const text = S.exportJSON();
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    const dt = U.today();
    a.href = URL.createObjectURL(blob);
    a.download = `life-os-backup-${dt}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(a.href);
    U.toast('⤓ Backup esportato');
  }

  function importFromFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        S.importFromJSON(e.target.result);
        U.toast('⤒ Backup importato · ricarico…');
        setTimeout(() => location.reload(), 800);
      } catch (err) {
        alert('Import fallito: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  function init() {
    U.$('#backup-export').addEventListener('click', exportToFile);
    U.$('#backup-import').addEventListener('click', () => U.$('#backup-file').click());
    U.$('#backup-file').addEventListener('change', e => {
      const f = e.target.files[0]; if (f) importFromFile(f);
      e.target.value = '';
    });
    U.$('#reset-all').addEventListener('click', () => S.reset());
  }

  return { init, exportToFile, importFromFile };
})();
