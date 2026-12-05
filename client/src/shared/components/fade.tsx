import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

type FadeDirection = "up" | "left" | "right";

type FadeProps = {
  children: ReactNode;
  direction?: FadeDirection;
  delay?: number;
  duration?: number;
  distance?: number;
  once?: boolean;
  margin?: string;
  ease?: [number, number, number, number];
  className?: string;
};

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function getTransform(direction: FadeDirection, distance: number) {
  if (direction === "left") return `translate3d(-${distance}px, 0, 0)`;
  if (direction === "right") return `translate3d(${distance}px, 0, 0)`;
  return `translate3d(0, ${distance}px, 0)`;
}

function getFadeStyle({
  visible,
  reducedMotion,
  direction,
  distance,
  duration,
  delay,
  easing,
}: {
  visible: boolean;
  reducedMotion: boolean;
  direction: FadeDirection;
  distance: number;
  duration: number;
  delay: number;
  easing: string;
}): CSSProperties {
  if (reducedMotion) return { opacity: 1 };

  return {
    opacity: visible ? 1 : 0,
    transform: visible
      ? "translate3d(0, 0, 0)"
      : getTransform(direction, distance),
    transition: `opacity ${duration}s ${easing} ${delay}s, transform ${duration}s ${easing} ${delay}s`,
  };
}

export function Fade({
  children,
  direction = "up",
  delay = 0,
  duration = 0.45,
  distance = 16,
  once = true,
  margin = "-60px",
  ease = [0.22, 1, 0.36, 1],
  className = "",
}: FadeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(prefersReducedMotion);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };

    setReducedMotion(media.matches);
    media.addEventListener("change", handleChange);

    return () => media.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setVisible(true);
      return;
    }

    const node = ref.current;

    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setVisible(false);
        }
      },
      { rootMargin: margin }
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [margin, once, reducedMotion]);

  const easing = `cubic-bezier(${ease.join(",")})`;
  const style = getFadeStyle({
    visible,
    reducedMotion,
    direction,
    distance,
    duration,
    delay,
    easing,
  });

  return (
    <div ref={ref} style={style} className={className}>
      {children}
    </div>
  );
}
