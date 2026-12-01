import './ilha.css';

// Monta a ilustração animada no lugar da grade de cartões de status. Sem JavaScript, os cartões ficam.
const alvo = document.getElementById('ciclo-3d');

if (alvo) {
  // React só baixa quando a seção chega perto da tela.
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const [{ createRoot }, { default: CicloStatus }] = await Promise.all([
      import('react-dom/client'),
      import('./CicloStatus.jsx'),
    ]);
    createRoot(alvo).render(<CicloStatus />);
  }, { rootMargin: '400px' });
  io.observe(alvo);
}
