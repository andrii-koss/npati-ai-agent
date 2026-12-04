import React, { type TextareaHTMLAttributes, useEffect, useLayoutEffect, useRef } from "react";

function resizeTextarea(textarea: HTMLTextAreaElement): number {
  const maxHeight = Math.min(Math.max(window.innerHeight * 0.52, 180), 520);
  textarea.style.height = "auto";
  const contentHeight = textarea.scrollHeight;
  textarea.style.height = Math.min(Math.max(contentHeight, 56), maxHeight) + "px";
  textarea.style.overflowY = contentHeight > maxHeight ? "auto" : "hidden";
  return contentHeight;
}

function syncComposerLayout(textarea: HTMLTextAreaElement) {
  const contentHeight = resizeTextarea(textarea);
  const form = textarea.closest(".onboarding-live-composer");
  const switcher = form?.querySelector(".composer-context-switcher");
  if (!form || !switcher) return;

  const text = textarea.value;
  const isMultiLine = contentHeight > 62 || text.includes("\n");
  const charThreshold = window.innerWidth <= 768 ? 26 : 50;
  const currentCompact = form.classList.contains("has-compact-context");
  const compact = Boolean(text.trim()) && (isMultiLine || text.length >= charThreshold - (currentCompact ? 6 : 0));
  form.classList.toggle("has-compact-context", compact);
  switcher.classList.toggle("is-compact", compact);
}

export function AutoResizeChatTextarea({ value, onInput, onTransitionEnd, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    if (textareaRef.current) syncComposerLayout(textareaRef.current);
  }, [value]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const handleResize = () => syncComposerLayout(textarea);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onInput={(event) => {
        if (value == null) syncComposerLayout(event.currentTarget);
        onInput?.(event);
      }}
      onTransitionEnd={(event) => {
        if (event.propertyName === "padding-right") resizeTextarea(event.currentTarget);
        onTransitionEnd?.(event);
      }}
      {...props}
    />
  );
}


