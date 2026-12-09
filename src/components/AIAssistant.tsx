import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Bot, Send, User, Sparkles, X, Minimize2, GripVertical } from 'lucide-react';
import { aiAPI } from '@/api/ai';

interface Message {
  role: 'user' | 'ai';
  content: string;
}

const STORAGE_KEY = 'campusspend_ai_pos';
const BUTTON_SIZE = 56;
const PADDING = 16;

export function AIAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'ai',
      content:
        'Hi there! I am your read-only CampusSpend AI Assistant. You can ask me questions about current system statistics, like "How many POs are pending?" or "What is our total vendor count?".',
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Position state (coordinates relative to top-left of viewport)
  const [position, setPosition] = useState<{ x: number; y: number }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
            return {
              x: Math.min(Math.max(PADDING, parsed.x), window.innerWidth - BUTTON_SIZE - PADDING),
              y: Math.min(Math.max(PADDING, parsed.y), window.innerHeight - BUTTON_SIZE - PADDING),
            };
          }
        }
      } catch (e) {
        // Fallback
      }
      return {
        x: Math.max(PADDING, window.innerWidth - BUTTON_SIZE - 24),
        y: Math.max(PADDING, window.innerHeight - BUTTON_SIZE - 24),
      };
    }
    return { x: 100, y: 100 };
  });

  const [isDragging, setIsDragging] = useState(false);
  const dragDataRef = useRef<{
    startX: number;
    startY: number;
    initialX: number;
    initialY: number;
    hasMoved: boolean;
  }>({
    startX: 0,
    startY: 0,
    initialX: 0,
    initialY: 0,
    hasMoved: false,
  });

  // Keep within bounds on window resize
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => {
        const clampedX = Math.min(Math.max(PADDING, prev.x), window.innerWidth - BUTTON_SIZE - PADDING);
        const clampedY = Math.min(Math.max(PADDING, prev.y), window.innerHeight - BUTTON_SIZE - PADDING);
        return { x: clampedX, y: clampedY };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-scroll chat messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestions = [
    'How many POs are pending?',
    'What is our total vendor count?',
    'Show me the database snapshot',
    'Draft an email to a vendor',
  ];

  const handleSuggestionClick = (suggestion: string) => {
    setShowSuggestions(false);
    setInput(suggestion);
    handleSend(suggestion);
  };

  const handleSend = async (overrideMessage?: string) => {
    const messageToSend = overrideMessage || input;
    if (!messageToSend.trim() || isLoading) return;

    const userMessage = messageToSend.trim();
    if (!overrideMessage) setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    const { response, error } = await aiAPI.sendMessage(userMessage);

    setIsLoading(false);
    if (error) {
      setMessages((prev) => [...prev, { role: 'ai', content: `[Error]: ${error}` }]);
    } else if (response) {
      setMessages((prev) => [...prev, { role: 'ai', content: response }]);
    }
  };

  const renderMessage = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  // Pointer drag handlers (unified for mouse + touch)
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    // Left mouse button or touch
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    dragDataRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialX: position.x,
      initialY: position.y,
      hasMoved: false,
    };

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setIsDragging(true);
  }, [position]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging) return;

    const deltaX = e.clientX - dragDataRef.current.startX;
    const deltaY = e.clientY - dragDataRef.current.startY;

    if (Math.hypot(deltaX, deltaY) > 4) {
      dragDataRef.current.hasMoved = true;
    }

    const nextX = Math.min(
      Math.max(PADDING, dragDataRef.current.initialX + deltaX),
      window.innerWidth - BUTTON_SIZE - PADDING
    );
    const nextY = Math.min(
      Math.max(PADDING, dragDataRef.current.initialY + deltaY),
      window.innerHeight - BUTTON_SIZE - PADDING
    );

    setPosition({ x: nextX, y: nextY });
  }, [isDragging]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!isDragging) return;

    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (err) {
      // Ignore
    }
    setIsDragging(false);

    if (dragDataRef.current.hasMoved) {
      // Save updated position to localStorage
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(position));
      } catch (err) {
        // Ignore
      }
    } else {
      // It was a tap / click, toggle chat window
      setOpen((prev) => !prev);
    }
  }, [isDragging, position]);

  // Compute smart chat window placement
  const isRightSide = position.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 500);
  const isBottomSide = position.y > (typeof window !== 'undefined' ? window.innerHeight / 2 : 400);

  const chatWindowStyle: React.CSSProperties = {
    position: 'fixed',
    zIndex: 99999,
  };

  if (typeof window !== 'undefined' && window.innerWidth < 640) {
    // Mobile: center dock or fit screen
    chatWindowStyle.bottom = '80px';
    chatWindowStyle.left = '16px';
    chatWindowStyle.right = '16px';
    chatWindowStyle.width = 'auto';
  } else {
    // Desktop: position smartly near the floating button
    if (isRightSide) {
      chatWindowStyle.right = `${Math.max(PADDING, window.innerWidth - position.x - BUTTON_SIZE)}px`;
    } else {
      chatWindowStyle.left = `${Math.max(PADDING, position.x)}px`;
    }

    if (isBottomSide) {
      chatWindowStyle.bottom = `${Math.max(PADDING, window.innerHeight - position.y + 12)}px`;
    } else {
      chatWindowStyle.top = `${Math.max(PADDING, position.y + BUTTON_SIZE + 12)}px`;
    }
  }

  return (
    <>
      {/* Chat Window */}
      {open && (
        <div
          style={chatWindowStyle}
          className="w-[360px] sm:w-[410px] h-[520px] max-h-[calc(100vh-100px)] bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 select-none"
        >
          {/* Header */}
          <div className="p-4 border-b bg-gradient-to-r from-indigo-600 to-indigo-700 flex flex-row items-center justify-between text-white shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="bg-white/20 p-2 rounded-full shadow-inner flex items-center justify-center">
                <Bot className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-semibold tracking-wide">CampusSpend AI</h3>
                <p className="text-[10px] text-indigo-100/90 font-medium">Real-time DB Assistant</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20 rounded-full h-8 w-8 transition-colors"
                onClick={() => setOpen(false)}
                title="Minimize chat"
                aria-label="Minimize chat"
              >
                <Minimize2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 p-4 bg-slate-50/70 dark:bg-background/95">
            <div className="flex flex-col gap-4 pb-4 select-text" ref={scrollRef}>
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex gap-3 max-w-[85%] ${
                    msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''
                  }`}
                >
                  <div
                    className={`shrink-0 h-8 w-8 rounded-full flex items-center justify-center shadow-sm text-xs font-bold ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300'
                    }`}
                  >
                    {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>
                  <div
                    className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-tr-sm shadow-md'
                        : 'bg-white dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-tl-sm whitespace-pre-wrap text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {renderMessage(msg.content)}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-3 max-w-[85%]">
                  <div className="shrink-0 h-8 w-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-700 dark:text-indigo-300 shadow-sm">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-tl-sm flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                    <span className="h-1.5 w-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                    <span className="h-1.5 w-1.5 bg-indigo-500 rounded-full animate-bounce"></span>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Suggestions & Input */}
          <div className="p-3 border-t bg-background flex flex-col gap-2">
            {showSuggestions && (
              <div className="flex flex-wrap gap-1.5 mb-2 animate-in fade-in slide-in-from-bottom-2">
                {suggestions.map((suggestion, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSuggestionClick(suggestion)}
                    className="text-xs px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-full transition-colors text-left border border-indigo-200 dark:border-indigo-800 font-medium"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className={`rounded-full h-9 w-9 shrink-0 transition-colors ${
                  showSuggestions
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300'
                    : 'text-muted-foreground hover:bg-muted'
                }`}
                onClick={() => setShowSuggestions(!showSuggestions)}
                title="Suggestions"
              >
                <Sparkles className="h-4 w-4" />
              </Button>
              <Input
                placeholder="Ask about POs, indents, vendors..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                className="flex-1 rounded-full bg-muted/60 border-slate-200 dark:border-slate-800 focus-visible:ring-indigo-500 text-xs sm:text-sm h-9"
              />
              <Button
                size="icon"
                className="rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-md h-9 w-9 shrink-0"
                onClick={() => handleSend()}
                disabled={!input.trim() || isLoading}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Draggable Action Widget */}
      <div
        style={{
          position: 'fixed',
          left: `${position.x}px`,
          top: `${position.y}px`,
          zIndex: 99999,
          touchAction: 'none',
          userSelect: 'none',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`group relative flex items-center justify-center cursor-grab active:cursor-grabbing transition-transform duration-100 ${
          isDragging ? 'scale-110' : 'hover:scale-105'
        }`}
        title="CampusSpend AI (Drag anywhere to move, tap to open)"
        role="button"
        tabIndex={0}
      >
        <div
          className={`h-14 w-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 ${
            open
              ? 'bg-slate-900 text-white ring-4 ring-slate-800/40'
              : 'bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white ring-4 ring-indigo-500/30 shadow-indigo-500/40'
          }`}
        >
          {open ? (
            <X className="h-6 w-6 transition-transform group-hover:rotate-90 duration-200" />
          ) : (
            <Sparkles className="h-6 w-6 transition-transform group-hover:scale-110 duration-200 animate-pulse" />
          )}
        </div>

        {/* Drag Indicator Tooltip on hover */}
        {!isDragging && (
          <span className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900/90 px-2 py-1 text-[10px] font-medium text-white opacity-0 shadow transition-opacity group-hover:opacity-100">
            Drag to move
          </span>
        )}
      </div>
    </>
  );
}
