import { getImageProps } from "next/image";

type Variant = { name: string; width: number; height: number };

type Props = {
  /** File stem in /public/home, without the -1x/-2x.webp suffix */
  name: string;
  width: number;
  height: number;
  alt: string;
  /** Hero images: eager + high fetch priority */
  priority?: boolean;
  /** Served at <=690px instead of the default crop */
  mobile?: Variant;
  className?: string;
  imgClassName?: string;
};

const srcSet = (name: string) => `/home/${name}-1x.webp 1x, /home/${name}-2x.webp 2x`;

/**
 * Screenshot with intrinsic size and art direction. Images are pre-sized 1x/2x
 * WebP files, so the Next optimizer is bypassed (`unoptimized`) while still
 * using next/image for loading, decoding and fetch priority behaviour.
 */
export default function HomeImage({ name, width, height, alt, priority, mobile, className, imgClassName }: Props) {
  const { props } = getImageProps({
    src: `/home/${name}-1x.webp`,
    width,
    height,
    alt,
    unoptimized: true,
    ...(priority ? { loading: "eager" as const, fetchPriority: "high" as const } : {}),
  });
  const { srcSet: _ignored, ...img } = props;
  void _ignored;
  const image = <img {...img} srcSet={srcSet(name)} className={imgClassName} />;
  if (!mobile) return image;
  return (
    <picture className={className}>
      <source media="(max-width: 690px)" width={mobile.width} height={mobile.height} srcSet={srcSet(mobile.name)} />
      {image}
    </picture>
  );
}
