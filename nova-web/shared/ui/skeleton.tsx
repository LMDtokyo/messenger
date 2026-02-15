"use client";

import { clsx } from "clsx";
import { motion } from "framer-motion";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return <div className={clsx("skeleton", className)} />;
}

const stagger = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25 } },
};

export function MessageSkeleton() {
  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="flex flex-col gap-3 p-4"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <motion.div
          key={i}
          variants={fadeUp}
          className={clsx("flex", i % 2 === 0 ? "justify-start" : "justify-end")}
        >
          <div
            className="skeleton h-12 rounded"
            style={{ width: `${140 + (i * 37) % 120}px` }}
          />
        </motion.div>
      ))}
    </motion.div>
  );
}

export function ChatListSkeleton() {
  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="flex flex-col gap-px"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <motion.div
          key={i}
          variants={fadeUp}
          className="flex items-center gap-3 px-3 py-2.5"
        >
          <div className="skeleton w-12 h-12 rounded-[35%] shrink-0" />
          <div className="flex-1 flex flex-col gap-1.5">
            <div className="skeleton h-4 w-28 rounded-xl" />
            <div className="skeleton h-3 w-44 rounded-xl" />
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
}

export function SettingsSkeleton() {
  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="max-w-2xl mx-auto space-y-8 px-4 py-6"
    >
      {Array.from({ length: 3 }, (_, i) => (
        <motion.div key={i} variants={fadeUp} className="space-y-3">
          <div className="skeleton h-5 w-32 rounded" />
          <div className="skeleton h-24 w-full rounded" />
          <div className="skeleton h-10 w-full rounded" />
        </motion.div>
      ))}
    </motion.div>
  );
}

export function ProfileSkeleton() {
  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="flex flex-col items-center py-6 px-4 gap-3"
    >
      <motion.div variants={fadeUp} className="skeleton w-[72px] h-[72px] rounded-[35%]" />
      <motion.div variants={fadeUp} className="skeleton h-4 w-20 rounded" />
      <motion.div variants={fadeUp} className="skeleton h-3 w-16 rounded" />
      <motion.div variants={fadeUp} className="skeleton h-8 w-32 rounded mt-2" />
    </motion.div>
  );
}
