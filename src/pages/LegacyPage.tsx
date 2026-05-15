import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { legacyPages, type LegacyPageId } from '../data/legacyPages';
import { startGeneration } from '../services/generation';
import { useFunnel } from '../context/FunnelContext';
import { createEventId, getCheckoutUrl, trackMetaEvent } from '../services/metaTracking';

const routeMap: Record<string, string> = {
  '/01-landing/index.html': '/',
  '/02-quiz-1/index.html': '/quiz',
  '/02-quiz-2/index.html': '/quiz/estilo',
  '/02-quiz-3/index.html': '/quiz/criando',
  '/03-lead-collection/index.html': '/lead',
  '/04-checkout/index.html': '/checkout',
  '/04-checkout-2/index.html': '/checkout/2',
};

const allowedExtensions = new Set(['jpg', 'jpeg', 'png', 'heic', 'heif']);
const maxUploadSize = 25 * 1024 * 1024;
const styleAssetSelector = 'img[src*="/02-quiz-2/assets/"]';
const leadPreviewSelector = 'img[alt="Selected Baby Portrait"], img[src*="/03-lead-collection/assets/flower-field.png"]';
const checkoutPreviewSelector = 'img[alt="Preview"], img[src*="/04-checkout/assets/flower-field.png"]';
const generatingLoaderSelector = 'svg[data-ts-generating-loader="true"], svg.animate-spin-slow';
const generatingLoaderCircumference = 2 * Math.PI * 32;
const checkoutPlanSelector = '[data-testid="checkout-btn-plan"]';

const checkoutPlanDetails: Record<
  string,
  {
    label: string;
    oldPrice: string;
    price: string;
    discountLabel: string;
    discountValue: string;
  }
> = {
  month: {
    label: 'Plano de 1 mês',
    oldPrice: 'R$ 59,95',
    price: 'R$ 19,95',
    discountLabel: 'Desconto (67%)',
    discountValue: '-R$ 40,00',
  },
  twoMonths: {
    label: 'Plano de 2 meses',
    oldPrice: 'R$ 99,99',
    price: 'R$ 29,95',
    discountLabel: 'Desconto (70%)',
    discountValue: '-R$ 70,04',
  },
  threeMonths: {
    label: 'Plano de 3 meses',
    oldPrice: 'R$ 129,99',
    price: 'R$ 44,95',
    discountLabel: 'Desconto (65%)',
    discountValue: '-R$ 85,04',
  },
};
const checkoutPlanValues: Record<string, number> = {
  month: 19.95,
  twoMonths: 29.95,
  threeMonths: 44.95,
};

function getUploadError(file: File) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!allowedExtensions.has(extension)) {
    return 'Use uma foto .jpg, .jpeg, .png, .heic ou .heif.';
  }

  if (file.size > maxUploadSize) {
    return 'O arquivo deve ter no máximo 25 MB.';
  }

  return '';
}

function cleanPath(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    return routeMap[url.pathname] ?? null;
  } catch {
    return routeMap[value] ?? null;
  }
}

function findText(element: Element | null) {
  return element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function findCheckoutReceivesSection(root: HTMLElement) {
  const headings = Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3'));
  const heading = headings.find((element) => normalizeText(findText(element)).includes('receber'));
  return heading?.closest<HTMLElement>('.max-w-\\[450px\\], .mx-auto') ?? heading ?? null;
}

function scrollToElement(element: HTMLElement) {
  const top = element.getBoundingClientRect().top + window.scrollY - 80;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}

function prepareLegacyImages(root: HTMLElement) {
  root.querySelectorAll<HTMLImageElement>('img').forEach((image, index) => {
    image.decoding = 'async';
    if (index > 4) {
      image.loading = 'lazy';
      image.removeAttribute('fetchpriority');
    }
  });
}

function prepareClickableRoles(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[role="button"]').forEach((element) => {
    if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '0');
    element.classList.add('ts-clickable-role');
  });
}

function findCheckoutActionSection(root: HTMLElement) {
  return root.querySelector<HTMLElement>(checkoutPlanSelector) ?? findCheckoutReceivesSection(root);
}

function getFaqAnswer(question: string) {
  const text = normalizeText(question);
  if (text.includes('tempo') || text.includes('quanto')) {
    return 'Depois do pagamento, seus retratos ficam disponiveis na sua galeria para acessar, baixar e compartilhar.';
  }
  if (text.includes('estilo')) {
    return 'Sim. Voce escolhe o estilo antes de criar a foto e pode usar os temas disponiveis na sua galeria.';
  }
  if (text.includes('imprimir')) {
    return 'Sim. Os retratos podem ser baixados e usados em albuns, presentes e impressoes pessoais.';
  }
  if (text.includes('cancelo') || text.includes('assinatura')) {
    return 'Voce pode cancelar a assinatura quando quiser. O acesso contratado continua disponivel durante o periodo pago.';
  }
  return 'Seu acesso fica protegido e disponivel para voce criar, baixar e compartilhar seus retratos.';
}

function setFaqItemState(item: HTMLElement, open: boolean) {
  const state = open ? 'open' : 'closed';
  item.dataset.state = state;
  item.setAttribute('data-state', state);

  const button = item.querySelector<HTMLButtonElement>('button[aria-controls]');
  button?.setAttribute('aria-expanded', String(open));
  button?.setAttribute('data-state', state);

  const heading = button?.closest<HTMLElement>('h3[data-orientation="vertical"]');
  heading?.setAttribute('data-state', state);

  const contentId = button?.getAttribute('aria-controls');
  const content = contentId ? item.querySelector<HTMLElement>(`#${CSS.escape(contentId)}`) : null;
  if (content) content.hidden = !open;
}

function prepareCheckoutFaq(root: HTMLElement) {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button[aria-controls][data-orientation="vertical"]'));

  buttons.forEach((button) => {
    const item = button.closest<HTMLElement>('div[data-orientation="vertical"]');
    const contentId = button.getAttribute('aria-controls');
    if (!item || !contentId) return;

    item.classList.add('ts-faq-item');
    button.classList.add('ts-faq-button');

    let content = item.querySelector<HTMLElement>(`#${CSS.escape(contentId)}`);
    if (!content) {
      content = document.createElement('div');
      content.id = contentId;
      content.className = 'ts-faq-content';
      content.setAttribute('role', 'region');
      content.setAttribute('aria-labelledby', button.id);
      content.textContent = getFaqAnswer(findText(button));
      item.appendChild(content);
    }

    setFaqItemState(item, item.getAttribute('data-state') === 'open');
  });
}

function setError(root: HTMLElement, id: string, message: string) {
  let error = root.querySelector<HTMLElement>(`#${id}`);
  const emailInput = id.includes('lead') ? root.querySelector<HTMLInputElement>('input[type="email"]') : null;

  if (!message) {
    error?.remove();
    if (emailInput) {
      emailInput.classList.remove('border-[#FF0000]');
      emailInput.style.removeProperty('border-color');
      emailInput.removeAttribute('aria-invalid');
    }
    return;
  }

  if (!error) {
    error = document.createElement('div');
    error.id = id;
    error.className = id.includes('upload') ? 'ts-upload-error' : 'ts-lead-error';
    const anchor =
      id.includes('upload') ? root.querySelector('#quizFileInput')?.closest('.space-y-\\[13px\\]') : root.querySelector('input[type="email"]')?.parentElement;
    anchor?.appendChild(error);
  }
  error.textContent = message;

  if (emailInput) {
    emailInput.classList.add('border-[#FF0000]');
    emailInput.style.setProperty('border-color', '#FF0000', 'important');
    emailInput.setAttribute('aria-invalid', 'true');
  }
}

function clearInitialLeadError(root: HTMLElement) {
  root.querySelector('form')?.setAttribute('novalidate', '');

  const emailInput = root.querySelector<HTMLInputElement>('input[type="email"]');
  if (!emailInput) return;

  emailInput.classList.remove('border-[#FF0000]');
  emailInput.style.removeProperty('border-color');
  emailInput.removeAttribute('aria-invalid');

  const staticError = Array.from(emailInput.parentElement?.children ?? []).find(
    (child) => child instanceof HTMLElement && child.textContent?.trim().toLowerCase() === 'obrigatório',
  );
  staticError?.remove();
}

function getStylePreviewUrl(styleId: string | null) {
  return styleId ? `/02-quiz-2/assets/${styleId}.png` : '/03-lead-collection/assets/flower-field.png';
}

function applySelectedStylePreview(root: HTMLElement, selector: string, styleId: string | null) {
  const previewUrl = getStylePreviewUrl(styleId);
  root.querySelectorAll<HTMLImageElement>(selector).forEach((image) => {
    image.src = previewUrl;
    image.classList.add('blur-[10px]');
  });
}

function enableContinue(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>('#continueBtn');
  if (!button) return;
  button.disabled = false;
  button.classList.remove('opacity-50', 'cursor-not-allowed');
}

function getStyleIdFromImage(image: HTMLImageElement) {
  return image.src.split('/').pop()?.replace(/\.(png|webp|jpg|jpeg)$/i, '') ?? 'flower-field';
}

function findStyleCard(target: Element) {
  const clickedCard = target.closest<HTMLElement>('[data-ts-style-id], [onclick*="02-quiz-3"]');
  const image =
    target.closest<HTMLImageElement>(styleAssetSelector) ??
    clickedCard?.querySelector<HTMLImageElement>(styleAssetSelector) ??
    target.querySelector<HTMLImageElement>(styleAssetSelector);
  if (!image) return null;

  let current: HTMLElement | null = clickedCard ?? image.parentElement;
  while (current && !current.dataset.tsStyleId && !current.getAttribute('onclick')?.includes('02-quiz-3')) current = current.parentElement;

  return current ? { card: current, image } : null;
}

function setSelectedStyleCard(root: HTMLElement, selectedCard: HTMLElement) {
  root.querySelectorAll<HTMLElement>(styleAssetSelector).forEach((image) => {
    const match = findStyleCard(image);
    if (!match) return;

    match.card.classList.remove('ts-selected-style', 'border-[#90119B]');
    match.card.classList.add('border-none');
    match.card.querySelectorAll<HTMLElement>('[data-ts-check="true"], .ts-original-check').forEach((node) => node.remove());
    Array.from(match.card.children).forEach((node) => {
      if (node instanceof HTMLElement && node.className.includes('right-2') && node.className.includes('top-2')) {
        node.remove();
      }
    });
    const label = match.card.querySelector<HTMLElement>('span.absolute.bottom-2');
    label?.classList.remove('ts-selected-style-label', 'bg-[#90119B]', 'text-white', 'shadow-[0px_2px_16px_0px_rgba(90,33,131,0.24)]', 'backdrop-blur-[4px]');
    label?.classList.add('bg-white/70', 'text-[#222222]', 'shadow');
  });

  selectedCard.classList.remove('border-none');
  selectedCard.classList.add('ts-selected-style', 'border-[#90119B]');
  const selectedLabel = selectedCard.querySelector<HTMLElement>('span.absolute.bottom-2');
  selectedLabel?.classList.remove('bg-white/70', 'text-[#222222]', 'shadow');
  selectedLabel?.classList.add('ts-selected-style-label', 'bg-[#90119B]', 'text-white', 'shadow-[0px_2px_16px_0px_rgba(90,33,131,0.24)]', 'backdrop-blur-[4px]');

  const check = document.createElement('span');
  check.dataset.tsCheck = 'true';
  check.className = 'absolute right-2 top-2 z-20';
  check.innerHTML =
    '<svg width="19" height="19" viewBox="0 0 19 19" fill="none" xmlns="http://www.w3.org/2000/svg" class="text-[#90119B]"><rect width="19" height="19" rx="9.5" fill="white"></rect><path fill-rule="evenodd" clip-rule="evenodd" d="M14.7494 4.28738L7.58741 11.5234L5.68688 9.3976C5.33678 9.05204 4.78663 9.03109 4.38651 9.3243C3.9964 9.62798 3.88637 10.162 4.12644 10.5914L6.37707 14.4241C6.59713 14.7801 6.97724 15 7.40736 15C7.81747 15 8.20758 14.7801 8.42764 14.4241C8.78774 13.9319 15.6597 5.3555 15.6597 5.3555C16.5599 4.3921 15.4696 3.54389 14.7494 4.27691V4.28738Z" fill="currentColor"></path></svg>';
  selectedCard.appendChild(check);
}

function prepareStyleCards(root: HTMLElement, selectedStyleId: string | null, setStyleId: (styleId: string | null) => void) {
  const matches = Array.from(root.querySelectorAll<HTMLImageElement>(styleAssetSelector))
    .map((image) => findStyleCard(image))
    .filter((match): match is { card: HTMLElement; image: HTMLImageElement } => Boolean(match));

  matches.forEach(({ card, image }) => {
    const styleId = card.dataset.tsStyleId ?? getStyleIdFromImage(image);
    card.dataset.tsStyleId = styleId;
    card.removeAttribute('onclick');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
  });

  const initialMatch = matches.find(({ card }) => card.dataset.tsStyleId === selectedStyleId) ?? matches[0];
  if (!initialMatch) return;

  setSelectedStyleCard(root, initialMatch.card);
  if (!selectedStyleId) setStyleId(initialMatch.card.dataset.tsStyleId ?? getStyleIdFromImage(initialMatch.image));
}

function selectStyleFromTarget(root: HTMLElement, target: Element, setStyleId: (styleId: string | null) => void) {
  const match = findStyleCard(target);
  if (!match) return false;

  const fileName = match.card.dataset.tsStyleId ?? getStyleIdFromImage(match.image);
  setSelectedStyleCard(root, match.card);
  setStyleId(fileName);
  return true;
}

function getCheckoutPlanId(card: HTMLElement) {
  const text = normalizeText(findText(card));
  if (text.includes('plano de 3')) return 'threeMonths';
  if (text.includes('plano de 2')) return 'twoMonths';
  return 'month';
}

function findCheckoutPlanCard(target: Element) {
  return target.closest<HTMLElement>(checkoutPlanSelector);
}

function getCheckoutPlanBody(card: HTMLElement) {
  return Array.from(card.children).find((child): child is HTMLElement => child instanceof HTMLElement && child.className.includes('border-[2px]'));
}

function getCheckoutPlanRadio(card: HTMLElement) {
  return Array.from(card.querySelectorAll<HTMLElement>('div')).find((node) => {
    const className = node.className;
    return className.includes('rounded-full') && className.includes('border-2') && className.includes('max-h-[20px]');
  });
}

function setSelectedCheckoutPlan(root: HTMLElement, selectedPlan: string, setSelectedPlan: (plan: string) => void, currentPlan?: string) {
  root.querySelectorAll<HTMLElement>(checkoutPlanSelector).forEach((card) => {
    card.classList.add('ts-checkout-plan-card');
    card.setAttribute('role', 'radio');
    card.setAttribute('tabindex', '0');
    card.removeAttribute('onclick');

    getCheckoutPlanBody(card)?.classList.add('ts-checkout-plan-body');
    getCheckoutPlanRadio(card)?.classList.add('ts-checkout-plan-radio');

    card.classList.remove('ts-selected-checkout-plan');
    card.setAttribute('aria-checked', 'false');

    if (getCheckoutPlanId(card) !== selectedPlan) return;

    card.classList.add('ts-selected-checkout-plan');
    card.setAttribute('aria-checked', 'true');
  });

  if (selectedPlan !== currentPlan) setSelectedPlan(selectedPlan);
}

function prepareCheckoutPlans(root: HTMLElement, selectedPlan: string, setSelectedPlan: (plan: string) => void) {
  const cards = Array.from(root.querySelectorAll<HTMLElement>(checkoutPlanSelector));
  if (!cards.length) return;

  cards.forEach((card) => {
    card.classList.add('ts-checkout-plan-card');
    card.setAttribute('role', 'radio');
    card.setAttribute('tabindex', '0');
    card.removeAttribute('onclick');
    getCheckoutPlanBody(card)?.classList.add('ts-checkout-plan-body');
    getCheckoutPlanRadio(card)?.classList.add('ts-checkout-plan-radio');
  });

  const activePlan = cards.some((card) => getCheckoutPlanId(card) === selectedPlan) ? selectedPlan : getCheckoutPlanId(cards[0]);
  setSelectedCheckoutPlan(root, activePlan, setSelectedPlan, selectedPlan);
}

function applyCheckoutOrderSummary(root: HTMLElement, selectedPlan: string) {
  const plan = checkoutPlanDetails[selectedPlan] ?? checkoutPlanDetails.month;
  const summaryHeading = Array.from(root.querySelectorAll<HTMLElement>('p')).find((node) => normalizeText(findText(node)) === 'resumo do pedido');
  const summary = summaryHeading?.parentElement;
  if (!summary) return;

  const rows = Array.from(summary.querySelectorAll<HTMLElement>('p'));
  const planRow = rows.find((row) => normalizeText(findText(row)).includes('plano de'));
  const discountRow = rows.find((row) => normalizeText(findText(row)).includes('desconto'));
  const totalRow = rows.find((row) => normalizeText(findText(row)).startsWith('total'));

  if (planRow) {
    const [label, priceGroup] = Array.from(planRow.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
    if (label) label.textContent = plan.label;
    if (priceGroup) {
      const [oldPrice, price] = Array.from(priceGroup.querySelectorAll<HTMLElement>('span'));
      if (oldPrice) oldPrice.textContent = plan.oldPrice;
      if (price) price.textContent = plan.price;
    }
  }

  if (discountRow) {
    const [label, value] = Array.from(discountRow.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
    if (label) label.textContent = plan.discountLabel;
    if (value) value.textContent = plan.discountValue;
  }

  if (totalRow) {
    const totalValues = Array.from(totalRow.querySelectorAll<HTMLElement>('span'));
    const totalValue = totalValues[totalValues.length - 1];
    if (totalValue) totalValue.textContent = plan.price;
  }
}

function setGeneratingProgress(root: HTMLElement | null, progress: number) {
  if (!root) return;

  const percent = Math.max(0, Math.min(100, Math.round(progress)));
  const loader = root.querySelector<SVGSVGElement>(generatingLoaderSelector);
  const percentText = loader?.parentElement?.querySelector<HTMLElement>('.absolute.inset-0.flex.items-center.justify-center');
  const progressCircle = loader?.querySelector<SVGCircleElement>('circle[stroke="#823E7A"]');

  if (loader) {
    loader.dataset.tsGeneratingLoader = 'true';
    loader.classList.remove('animate-spin-slow');
  }
  if (percentText) percentText.textContent = `${percent}%`;
  if (progressCircle) {
    const visibleArc = (percent / 100) * generatingLoaderCircumference;
    progressCircle.setAttribute('stroke-dasharray', `${visibleArc} ${generatingLoaderCircumference}`);
    progressCircle.setAttribute('stroke-dashoffset', '0');
    progressCircle.style.transform = 'rotate(-90deg)';
    progressCircle.style.transformOrigin = '40px 40px';
    progressCircle.style.transition = 'stroke-dasharray 180ms linear';
  }
}

function getPlanValue(plan: string) {
  return checkoutPlanValues[plan] ?? checkoutPlanValues.month;
}

export function LegacyPage({ pageId }: { pageId: LegacyPageId }) {
  const source = legacyPages[pageId];
  const rootRef = useRef<HTMLDivElement>(null);
  const generationRunRef = useRef(0);
  const navigate = useNavigate();
  const location = useLocation();
  const funnel = useFunnel();
  const funnelRef = useRef(funnel);
  funnelRef.current = funnel;

  useLayoutEffect(() => {
    document.title = source.title;
    document.documentElement.lang = 'pt-BR';
    document.body.className = source.bodyClass;

    return () => {
      document.body.className = '';
    };
  }, [source.bodyClass, source.title]);

  useLayoutEffect(() => {
    window.scrollTo({ left: 0, top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    prepareLegacyImages(root);
    prepareClickableRoles(root);
  }, [source.html]);

  useEffect(() => {
    if (pageId !== 'generating') return;

    const runId = generationRunRef.current + 1;
    generationRunRef.current = runId;
    let active = true;
    const root = rootRef.current;
    const startedAt = window.performance.now();
    const durationMs = 10000;
    let animationFrame = 0;
    setGeneratingProgress(root, 0);

    const easeOutCubic = (value: number) => 1 - Math.pow(1 - value, 3);
    const easeInOutCubic = (value: number) => (value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2);
    const progressForElapsed = (elapsed: number) => {
      const t = Math.min(1, elapsed / durationMs);
      if (t < 0.18) return easeOutCubic(t / 0.18) * 30;
      if (t < 0.62) return 30 + easeInOutCubic((t - 0.18) / 0.44) * 42;
      if (t < 0.86) return 72 + easeOutCubic((t - 0.62) / 0.24) * 18;
      return 90 + Math.pow((t - 0.86) / 0.14, 1.8) * 10;
    };

    const tick = () => {
      if (!active || generationRunRef.current !== runId) return;
      const elapsed = window.performance.now() - startedAt;
      setGeneratingProgress(root, progressForElapsed(elapsed));
      if (elapsed < durationMs) {
        animationFrame = window.requestAnimationFrame(tick);
      }
    };

    animationFrame = window.requestAnimationFrame(tick);

    const minimumDuration = new Promise((resolve) => window.setTimeout(resolve, durationMs));
    const generation = startGeneration({ photo: funnel.photo, styleId: funnel.styleId, email: funnel.email });

    Promise.all([generation, minimumDuration]).then(([result]) => {
      if (!active || generationRunRef.current !== runId) return;
      setGeneratingProgress(root, 100);
      window.setTimeout(() => {
        if (!active || generationRunRef.current !== runId) return;
        funnel.setGenerationResult(result);
        navigate('/lead');
      }, 450);
    });

    return () => {
      active = false;
      window.cancelAnimationFrame(animationFrame);
    };
  }, [navigate, pageId]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const emailInput = root.querySelector<HTMLInputElement>('input[type="email"]');
    if (pageId === 'lead') clearInitialLeadError(root);
    if (emailInput && funnel.email) emailInput.value = funnel.email;
  }, [funnel.email, location.pathname, pageId]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (pageId === 'lead') applySelectedStylePreview(root, leadPreviewSelector, funnel.styleId);
    if (pageId === 'checkout') applySelectedStylePreview(root, checkoutPreviewSelector, funnel.styleId);
  }, [funnel.styleId, pageId]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || pageId !== 'style') return;
    prepareStyleCards(root, funnel.styleId, funnel.setStyleId);

    const onNativeClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const button = target.closest<HTMLButtonElement>('button');
      if (button && /CONTINUAR/i.test(findText(button))) return;

      if (!findStyleCard(target)) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      selectStyleFromTarget(root, target, funnel.setStyleId);
    };

    const onNativeKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target;
      if (!(target instanceof Element) || !findStyleCard(target)) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      selectStyleFromTarget(root, target, funnel.setStyleId);
    };

    root.addEventListener('click', onNativeClick, { capture: true });
    root.addEventListener('keydown', onNativeKeyDown, { capture: true });
    return () => {
      root.removeEventListener('click', onNativeClick, { capture: true });
      root.removeEventListener('keydown', onNativeKeyDown, { capture: true });
    };
  }, [funnel.setStyleId, funnel.styleId, pageId]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || pageId !== 'checkout') return;
    prepareCheckoutPlans(root, funnel.selectedPlan, funnel.setSelectedPlan);
    prepareCheckoutFaq(root);

    const toggleFaqFromTarget = (target: Element) => {
      const button = target.closest<HTMLButtonElement>('.ts-faq-button');
      const item = button?.closest<HTMLElement>('.ts-faq-item');
      if (!button || !item) return false;

      setFaqItemState(item, item.getAttribute('data-state') !== 'open');
      return true;
    };

    const onNativeClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || !toggleFaqFromTarget(target)) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    };

    const onNativeKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (toggleFaqFromTarget(target)) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        return;
      }

      const card = findCheckoutPlanCard(target);
      if (!card) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setSelectedCheckoutPlan(root, getCheckoutPlanId(card), funnel.setSelectedPlan, funnel.selectedPlan);
    };

    root.addEventListener('click', onNativeClick, { capture: true });
    root.addEventListener('keydown', onNativeKeyDown, { capture: true });
    return () => {
      root.removeEventListener('click', onNativeClick, { capture: true });
      root.removeEventListener('keydown', onNativeKeyDown, { capture: true });
    };
  }, [funnel.selectedPlan, funnel.setSelectedPlan, pageId]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || (pageId !== 'checkout' && pageId !== 'checkout2')) return;

    const faqContainer = root.querySelector<HTMLElement>('.ts-faq');
    if (!faqContainer) return;

    const allDetails = Array.from(faqContainer.querySelectorAll<HTMLDetailsElement>('details'));

    const handleToggle = (event: Event) => {
      const target = event.target as HTMLDetailsElement;
      if (!target.open) return;
      allDetails.forEach((details) => {
        if (details !== target && details.open) {
          details.open = false;
        }
      });
    };

    allDetails.forEach((details) => {
      details.addEventListener('toggle', handleToggle);
    });

    return () => {
      allDetails.forEach((details) => {
        details.removeEventListener('toggle', handleToggle);
      });
    };
  }, [pageId]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || pageId !== 'checkout2') return;
    applyCheckoutOrderSummary(root, funnel.selectedPlan);
  }, [funnel.selectedPlan, pageId]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || pageId !== 'upload') return;

    const input = root.querySelector<HTMLInputElement>('#quizFileInput');
    if (!input) return;

    const handleChange = () => {
      const file = input.files?.[0];
      if (!file) return;

      const error = getUploadError(file);
      if (error) {
        setError(root, 'ts-upload-error', error);
        input.value = '';
        funnelRef.current.setPhoto(null);
        return;
      }

      setError(root, 'ts-upload-error', '');
      funnelRef.current.setPhoto({
        name: file.name,
        size: file.size,
        type: file.type,
        lastModified: file.lastModified,
      });
      enableContinue(root);

      const uploadContainer = input.closest<HTMLElement>('[role="button"]');
      if (!uploadContainer) return;

      uploadContainer.style.position = 'relative';
      uploadContainer.querySelector('.ts-upload-overlay')?.remove();

      const overlay = document.createElement('div');
      overlay.className = 'ts-upload-overlay';
      overlay.style.opacity = '1';
      overlay.style.pointerEvents = 'auto';
      overlay.innerHTML = '<div class="ts-upload-spinner"></div>';
      uploadContainer.appendChild(overlay);

      window.setTimeout(() => {
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
        window.setTimeout(() => overlay.remove(), 200);
      }, 600);
    };

    input.addEventListener('change', handleChange);
    return () => {
      input.removeEventListener('change', handleChange);
    };
  }, [pageId]);

  const handleSubmit = (event: React.FormEvent<HTMLDivElement>) => {
    if (pageId !== 'lead') return;
    const form = (event.target as Element).closest('form');
    if (!form) return;

    event.preventDefault();
    const root = rootRef.current;
    const email = root?.querySelector<HTMLInputElement>('input[type="email"]')?.value.trim() ?? '';
    const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!root || !isValid) {
      if (root) setError(root, 'ts-lead-error', email ? 'Digite um e-mail válido.' : 'Obrigatório');
      return;
    }

    setError(root, 'ts-lead-error', '');
    funnel.setEmail(email);
    trackMetaEvent('Lead', {
      eventId: createEventId('Lead'),
      email,
      customData: {
        content_name: 'Maquina do Tempo lead',
        content_category: 'baby portrait funnel',
      },
    });
    navigate('/checkout');
  };

  const redirectToExternalCheckout = () => {
    const plan = funnelRef.current.selectedPlan;
    const value = getPlanValue(plan);
    const email = funnelRef.current.email;

    trackMetaEvent('InitiateCheckout', {
      eventId: createEventId('InitiateCheckout'),
      email,
      customData: {
        currency: 'BRL',
        value,
        content_name: checkoutPlanDetails[plan]?.label ?? checkoutPlanDetails.month.label,
        content_category: 'baby portrait plan',
        content_ids: [plan],
        num_items: 1,
        plan,
      },
    });

    const checkoutUrl = getCheckoutUrl({ email, plan, value, currency: 'BRL' });
    if (checkoutUrl) {
      window.location.assign(checkoutUrl);
      return;
    }

    window.alert('Checkout indisponivel. Configure VITE_CHECKOUT_URL para continuar.');
  };

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as Element;
    const anchor = target.closest<HTMLAnchorElement>('a[href]');
    const button = target.closest<HTMLButtonElement>('button');
    const roleButton = target.closest<HTMLElement>('[role="button"]');
    const inlineClickElement = target.closest<HTMLElement>('[onclick]');
    const inlineRoute = inlineClickElement?.getAttribute('onclick')?.match(/['"]([^'"]+\.html)['"]/)?.[1] ?? null;
    const clickedText = findText(button ?? anchor ?? inlineClickElement ?? roleButton);
    const normalizedClickedText = normalizeText(clickedText);

    if (anchor?.getAttribute('href') === '#') {
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      return;
    }

    if (pageId === 'style') {
      const isContinueButton = button && /CONTINUAR/i.test(clickedText);
      const match = findStyleCard(target);

      if (match && !isContinueButton) {
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();

        const root = rootRef.current;
        if (root) selectStyleFromTarget(root, target, funnel.setStyleId);
        return;
      }
    }

    if (pageId === 'checkout' && normalizedClickedText.includes('ver minha foto')) {
      const targetSection = rootRef.current ? findCheckoutReceivesSection(rootRef.current) : null;
      if (!targetSection) return;

      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      scrollToElement(targetSection);
      return;
    }

    if (pageId === 'checkout') {
      const root = rootRef.current;
      const planCard = findCheckoutPlanCard(target);
      if (root && planCard) {
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
        setSelectedCheckoutPlan(root, getCheckoutPlanId(planCard), funnel.setSelectedPlan, funnel.selectedPlan);
        return;
      }

      if (normalizedClickedText.includes('pegar agora')) {
        const targetSection = root ? findCheckoutActionSection(root) : null;
        if (targetSection) {
          event.preventDefault();
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          scrollToElement(targetSection);
        }
        return;
      }

      const isUnlockGalleryButton = normalizedClickedText.includes('desbloquear') && normalizedClickedText.includes('galeria');
      const checkoutRoute = cleanPath(anchor?.getAttribute('href') ?? button?.getAttribute('onclick')?.match(/['"]([^'"]+\.html)['"]/)?.[1] ?? inlineRoute);
      if (isUnlockGalleryButton) {
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
        redirectToExternalCheckout();
        return;
      }

      if (checkoutRoute === '/checkout/2' && !isUnlockGalleryButton) {
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
        return;
      }
    }

    if (pageId === 'checkout2' && normalizedClickedText.includes('voltar')) {
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      navigate('/checkout');
      return;
    }

    const route = cleanPath(anchor?.getAttribute('href') ?? button?.getAttribute('onclick')?.match(/['"]([^'"]+\.html)['"]/)?.[1] ?? inlineRoute);
    const isContinue = /CONTINUAR|ENVIAR|Finalizar Pedido|Resgatar|Comecar|Começar/i.test(clickedText);
    const fallbackRoute =
      pageId === 'upload' && isContinue
        ? '/quiz/estilo'
        : pageId === 'style' && isContinue
          ? '/quiz/criando'
          : pageId === 'checkout' && isContinue
            ? 'external-checkout'
            : pageId === 'checkout2' && /Finalizar Pedido/i.test(clickedText)
              ? 'payment'
              : null;

    const nextRoute = route ?? fallbackRoute;
    if (!nextRoute) return;

    event.preventDefault();
    event.stopPropagation();
    event.nativeEvent.stopImmediatePropagation();

    if (nextRoute === 'payment') {
      window.alert('Obrigado pelo seu interesse! Esta é uma demonstração do funil.');
      return;
    }

    if (nextRoute === 'external-checkout') {
      redirectToExternalCheckout();
      return;
    }

    if (pageId === 'upload' && nextRoute === '/quiz/estilo' && !funnel.photo) {
      const root = rootRef.current;
      const file = root?.querySelector<HTMLInputElement>('#quizFileInput')?.files?.[0];
      if (!root || !file) {
        if (root) setError(root, 'ts-upload-error', 'Envie uma foto antes de continuar.');
        return;
      }

      const error = getUploadError(file);
      if (error) {
        setError(root, 'ts-upload-error', error);
        return;
      }

      funnel.setPhoto({
        name: file.name,
        size: file.size,
        type: file.type,
        lastModified: file.lastModified,
      });
    }

    navigate(nextRoute);
  };

  return (
    <div
      ref={rootRef}
      className="legacy-page"
      onClickCapture={handleClick}
      onSubmit={handleSubmit}
      dangerouslySetInnerHTML={{ __html: source.html }}
    />
  );
}
