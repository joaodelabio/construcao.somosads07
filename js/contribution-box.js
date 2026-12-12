const PENDING_MARKER = "[PENDENTE DE PREENCHIMENTO]";

function isPending(value) {
  return !value || String(value).trim() === "" || String(value).includes(PENDING_MARKER);
}

function normalizePixCopyValue(rawValue) {
  const trimmed = String(rawValue).trim();
  if (/^[\d.\-/\s]+$/.test(trimmed)) {
    return trimmed.replace(/\D/g, "");
  }
  return trimmed;
}

function selectNodeText(node) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  selection.removeAllRanges();
  selection.addRange(range);
}

function bindCopyButton(buttonEl, statusEl, sourceNode, copyText, idleLabel, successLabel) {
  let timer = null;

  if (isPending(copyText)) {
    buttonEl.disabled = true;
    buttonEl.textContent = "Aguardando dados oficiais";
    statusEl.textContent = "";
    return;
  }

  buttonEl.disabled = false;
  buttonEl.textContent = idleLabel;

  buttonEl.addEventListener("click", async () => {
    const cleanText = normalizePixCopyValue(copyText);
    const showSuccess = () => {
      buttonEl.textContent = successLabel;
      statusEl.textContent = successLabel;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        buttonEl.textContent = idleLabel;
      }, 3000);
    };

    const showFallback = () => {
      selectNodeText(sourceNode);
      buttonEl.textContent = "Selecione e copie";
      statusEl.textContent = "Texto selecionado para cópia manual.";
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(cleanText);
        showSuccess();
      } catch {
        showFallback();
      }
    } else {
      showFallback();
    }
  });
}

export function renderContributionBox(contribution) {
  const data = contribution || {};

  const pixEl = document.getElementById("contrib-pix-key");
  const copyPixBtn = document.getElementById("copy-pix-btn");
  const copyPixStatus = document.getElementById("copy-pix-status");
  const qrImg = document.getElementById("contrib-qr-img");

  const pixValue = data.pixKey || PENDING_MARKER;

  pixEl.textContent = pixValue;

  if (data.qrImageSrc) {
    qrImg.src = data.qrImageSrc;
  }

  bindCopyButton(
    copyPixBtn,
    copyPixStatus,
    pixEl,
    pixValue,
    "Copiar chave Pix",
    "Chave Pix copiada!"
  );
}
