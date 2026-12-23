// =========================================
// CONTROL DE PANTALLA DE PRESENTACIÓN (WEBP ANIMADO)
// =========================================
(function iniciarIntroXertify() {
  const introSplash = document.getElementById('intro-splash');
  const introMedia = document.getElementById('intro-video');
  const btnOmitir = document.getElementById('btn-intro-omitir');
  const btnSonido = document.getElementById('btn-intro-sonido');

  if (!introSplash || !introMedia) return;

  const urlParams = new URLSearchParams(window.location.search);
  const tieneCodigo = Boolean(urlParams.get('id'));

  if (!tieneCodigo) {
    introSplash.remove();
    return;
  }

  // Duración exacta de tu animación (3.63 seg -> 3650 ms)
  const DURACION_INTRO_MS = 3650;

  document.body.style.overflow = 'hidden';
  let introCerrada = false;
  let timerCierre = null;

  const cerrarIntro = () => {
    if (introCerrada) return;
    introCerrada = true;
    clearTimeout(timerCierre);

    introSplash.classList.add('fade-out');
    document.body.style.overflow = '';

    setTimeout(() => {
      introSplash.remove();
    }, 450);
  };

  // Sonido navideño corto (1 segundo) al tocar "Activar sonido"
  function reproducirSonidoNavideno() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const ahora = ctx.currentTime;

      const notas = [
        { freq: 659.25, inicio: 0.00, dur: 0.16 }, // Mi5
        { freq: 659.25, inicio: 0.16, dur: 0.16 }, // Mi5
        { freq: 659.25, inicio: 0.32, dur: 0.28 }, // Mi5
        { freq: 783.99, inicio: 0.58, dur: 0.18 }, // Sol5
        { freq: 1046.50, inicio: 0.74, dur: 0.35 } // Do6
      ];

      notas.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, ahora + n.inicio);

        gain.gain.setValueAtTime(0.001, ahora + n.inicio);
        gain.gain.exponentialRampToValueAtTime(0.22, ahora + n.inicio + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ahora + n.inicio + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ahora + n.inicio);
        osc.stop(ahora + n.inicio + n.dur + 0.02);
      });
    } catch (e) {
      console.log('Audio no soportado:', e);
    }
  }

  if (btnOmitir) {
    btnOmitir.addEventListener('click', (e) => {
      e.stopPropagation();
      cerrarIntro();
    });
  }

    if (btnSonido) {
    btnSonido.addEventListener('click', (e) => {
      e.stopPropagation();
      reproducirSonidoNavideno();
      btnSonido.textContent = 'Sonido activado';
      btnSonido.classList.add('activado');
    });
  }


  fetch('video.php?v=21')
    .then(async (res) => {
      const texto = await res.text();
      try {
        return JSON.parse(texto);
      } catch (e) {
        if (!sessionStorage.getItem('xertify_video_recargado')) {
          sessionStorage.setItem('xertify_video_recargado', 'true');
          window.location.reload();
          return new Promise(() => {});
        }
        throw new Error('InfinityFree bloqueó video.php');
      }
    })
    .then((data) => {
      sessionStorage.removeItem('xertify_video_recargado');
      if (!data.ok || !data.webp_base64) {
        throw new Error('JSON sin webp');
      }

      introMedia.onload = () => {
        timerCierre = setTimeout(cerrarIntro, DURACION_INTRO_MS);
      };

      introMedia.onerror = cerrarIntro;
      introMedia.src = `data:image/webp;base64,${data.webp_base64}`;
    })
    .catch(() => {
      cerrarIntro();
    });
})();

const params = new URLSearchParams(window.location.search);
const certId = (params.get('id') || '').toUpperCase();

let urlPdf = '';
let pdfBlobUrl = '';
let info = null;
let pdfDoc = null;
let pageNum = 1;
let renderizando = false;

async function renderizarPagina(num) {
  if (!pdfDoc || renderizando) return;
  renderizando = true;

  try {
    const page = await pdfDoc.getPage(num);
    const canvas = document.getElementById('pdf-canvas');
    const context = canvas.getContext('2d');

    const viewport = page.getViewport({ scale: 2.5 });
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    context.clearRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: context,
      viewport: viewport
    }).promise;

    document.getElementById('page-num').textContent = num;
    document.getElementById('top-page-badge').textContent = `${num}/${pdfDoc.numPages}`;
  } catch (err) {
    console.error("Error al renderizar página:", err);
  } finally {
    renderizando = false;
  }
}

async function cargarPdfDesdeBase64(base64Data) {
  try {
    if (typeof pdfjsLib === 'undefined') {
      alert("Error: La librería PDF.js no cargó. Revisa tu conexión.");
      return;
    }

    const base64Limpio = base64Data
      .replace(/^data:application\/pdf;base64,/, '')
      .replace(/\s+/g, '');

    const raw = atob(base64Limpio);
    const uint8Array = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      uint8Array[i] = raw.charCodeAt(i);
    }

    const blob = new Blob([uint8Array], { type: 'application/pdf' });
    pdfBlobUrl = URL.createObjectURL(blob);

    const loadingTask = pdfjsLib.getDocument({ data: uint8Array });
    pdfDoc = await loadingTask.promise;

    document.getElementById('page-count').textContent = pdfDoc.numPages;
    renderizarPagina(pageNum);
  } catch (error) {
    console.error(error);
    alert("Error al dibujar PDF: " + error.message);
  }
}

function prepararVistaVerificacion(datos) {
  const nombreCompleto = `${datos.nombres || ''} ${datos.apellidos || ''}`.trim();

  document.getElementById('verif-universidad').textContent = datos.universidad || 'Institución Verificada';
  document.getElementById('verif-persona').textContent = nombreCompleto || 'Titular del Certificado';
  document.getElementById('verif-fecha-expedicion').textContent = datos.fecha_grado || 'No registrada';

  document.getElementById('verif-doc-id').textContent = datos.documento_identidad || '---';
  document.getElementById('verif-acta').textContent = datos.acta_numero || '---';
  document.getElementById('verif-hash-code').textContent = datos.codigo_qr || certId;
  document.getElementById('verif-estado-badge').textContent = (datos.estado || 'VÁLIDO').toUpperCase();

  const qrContainer = document.getElementById('verif-qr-container');
  if (qrContainer && typeof QRCode !== 'undefined') {
    qrContainer.innerHTML = '';
    new QRCode(qrContainer, {
      text: window.location.href,
      width: 160,
      height: 160,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });
  }
}
if (certId) {
  fetch(`buscar.php?id=${encodeURIComponent(certId)}`)
    .then(async (res) => {
      const texto = await res.text();
      try {
        return JSON.parse(texto);
      } catch (e) {
        if (!sessionStorage.getItem('xertify_recargado')) {
          sessionStorage.setItem('xertify_recargado', 'true');
          window.location.reload();
          return new Promise(() => {});
        }
        throw new Error('El servidor no devolvió un JSON válido.');
      }
    })
    .then(respuesta => {
      sessionStorage.removeItem('xertify_recargado');
      if (respuesta.encontrado) {
        info = respuesta.datos;
        urlPdf = info.archivo_pdf;

        const tituloEl = document.getElementById('info-titulo');
        const uniEl = document.getElementById('info-universidad');
        const codigoEl = document.getElementById('info-codigo');

        if (tituloEl) tituloEl.textContent = info.titulo || 'CERTIFICADO';
        if (uniEl) uniEl.textContent = info.universidad || '';
        if (codigoEl) codigoEl.textContent = info.codigo_qr || certId;

        prepararVistaVerificacion(info);

        if (info.pdf_base64) {
          cargarPdfDesdeBase64(info.pdf_base64);
        } else {
          alert("El servidor no envió los datos del PDF.");
        }
      } else {
        const tituloEl = document.getElementById('info-titulo');
        if (tituloEl) tituloEl.textContent = "CERTIFICADO NO ENCONTRADO";
      }
    })
    .catch(err => {
      console.error("Error de conexión:", err);
    });
} else {
  const tituloEl = document.getElementById('info-titulo');
  if (tituloEl) tituloEl.textContent = "SIN CÓDIGO DE VERIFICACIÓN";
}

// =========================================
// CONTROLES DE PAGINACIÓN DEL PDF
// =========================================
document.getElementById('prev-page')?.addEventListener('click', () => {
  if (pageNum <= 1) return;
  pageNum--;
  renderizarPagina(pageNum);
});

document.getElementById('next-page')?.addEventListener('click', () => {
  if (!pdfDoc || pageNum >= pdfDoc.numPages) return;
  pageNum++;
  renderizarPagina(pageNum);
});

// =========================================
// CAMBIO ENTRE VISTA CERTIFICADO Y VERIFICACIÓN
// =========================================
const vistaCertificado = document.getElementById('vista-certificado');
const vistaVerificacion = document.getElementById('vista-verificacion');

document.getElementById('btnAbrirVerificacion')?.addEventListener('click', () => {
  if (vistaCertificado) vistaCertificado.style.display = 'none';
  if (vistaVerificacion) vistaVerificacion.style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

document.getElementById('btnVolverCertificado')?.addEventListener('click', () => {
  if (vistaVerificacion) vistaVerificacion.style.display = 'none';
  if (vistaCertificado) vistaCertificado.style.display = 'flex';
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// =========================================
// MODAL DESCARGAR CERTIFICADO
// =========================================
const modalDescargar = document.getElementById('modal-descargar');
const btnCerrarModal = document.getElementById('btn-cerrar-modal');
const optDueno = document.getElementById('opt-dueno');
const optConsultante = document.getElementById('opt-consultante');
const pistaCorreoBox = document.getElementById('pista-correo-box');
const pistaCorreoValor = document.getElementById('pista-correo-valor');
const inputCorreoDescarga = document.getElementById('input-correo-descarga');
const btnEnviarCodigo = document.getElementById('btn-enviar-codigo');
const modalErrorMsg = document.getElementById('modal-error-msg');
const formVerificarDescarga = document.getElementById('form-verificar-descarga');

function generarPistaCorreo(datos) {
  if (!datos) return 'us***@***.edu.co';
  if (datos.correo_pista) return datos.correo_pista;
  const iniciales = (datos.nombres || 'us').trim().toLowerCase().slice(0, 2);
  return `${iniciales}***@***.ibero.edu.co`;
}

document.getElementById('btnAbrirDescarga')?.addEventListener('click', () => {
  if (pistaCorreoValor) {
    pistaCorreoValor.textContent = generarPistaCorreo(info);
  }
  if (modalErrorMsg) modalErrorMsg.style.display = 'none';
  if (inputCorreoDescarga) inputCorreoDescarga.value = '';
  if (btnEnviarCodigo) btnEnviarCodigo.disabled = true;
  if (modalDescargar) modalDescargar.style.display = 'flex';
});

btnCerrarModal?.addEventListener('click', () => {
  if (modalDescargar) modalDescargar.style.display = 'none';
});

modalDescargar?.addEventListener('click', (e) => {
  if (e.target === modalDescargar) {
    modalDescargar.style.display = 'none';
  }
});

optDueno?.addEventListener('click', () => {
  optDueno.classList.add('selected');
  optConsultante?.classList.remove('selected');
  if (pistaCorreoBox) pistaCorreoBox.style.display = 'block';
});

optConsultante?.addEventListener('click', () => {
  optConsultante.classList.add('selected');
  optDueno?.classList.remove('selected');
  if (pistaCorreoBox) pistaCorreoBox.style.display = 'none';
});

inputCorreoDescarga?.addEventListener('input', () => {
  const val = inputCorreoDescarga.value.trim();
  const esValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  if (btnEnviarCodigo) btnEnviarCodigo.disabled = !esValido;
  if (modalErrorMsg) modalErrorMsg.style.display = 'none';
});

formVerificarDescarga?.addEventListener('submit', (e) => {
  e.preventDefault();
  if (modalErrorMsg) modalErrorMsg.style.display = 'block';
});

// =========================================
// BOTONES ADICIONALES (BLOCKCHAIN, FULLSCREEN, COPIAR, BUSCAR, TEMA)
// =========================================
document.getElementById('btnCadenaBloques')?.addEventListener('click', () => {
  const box = document.getElementById('verif-blockchain-details');
  if (box) box.style.display = box.style.display === 'none' ? 'flex' : 'none';
});

document.getElementById('btnFullscreen')?.addEventListener('click', () => {
  const visor = document.getElementById('visorContainer');
  if (visor?.requestFullscreen) {
    visor.requestFullscreen();
  } else if (visor?.webkitRequestFullscreen) {
    visor.webkitRequestFullscreen();
  }
});

document.getElementById('btn-copiar-codigo')?.addEventListener('click', () => {
  const codigoTexto = document.getElementById('info-codigo')?.textContent;
  if (codigoTexto && codigoTexto !== '---') {
    navigator.clipboard.writeText(codigoTexto).then(() => {
      const toast = document.getElementById('msg-copiado');
      if (toast) {
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2000);
      }
    });
  }
});

document.getElementById('form-buscar-otro')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nuevoCodigo = document.getElementById('input-otro-codigo').value.trim();
  if (nuevoCodigo) {
    window.location.href = `index.html?id=${encodeURIComponent(nuevoCodigo)}`;
  }
});

const btnClaro = document.getElementById('btn-tema-claro');
const btnOscuro = document.getElementById('btn-tema-oscuro');

btnClaro?.addEventListener('click', () => {
  document.body.classList.remove('dark-mode');
  btnClaro.classList.add('active');
  btnOscuro?.classList.remove('active');
});

btnOscuro?.addEventListener('click', () => {
  document.body.classList.add('dark-mode');
  btnOscuro.classList.add('active');
  btnClaro?.classList.remove('active');
});
