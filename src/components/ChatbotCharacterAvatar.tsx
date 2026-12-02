export type ChatbotExpression = 'greeting' | 'happy' | 'thinking' | 'attentive';

export type ChatbotAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export const CHATBOT_CHARACTER_SHEET_SRC = '/assets/aistudio/image_9f01dfe5_a4ad20db.jpg';

const EXPRESSION_CLASS_MAP: Record<ChatbotExpression, string> = {
  greeting: 'chatbot-sprite-greeting',
  happy: 'chatbot-sprite-happy',
  thinking: 'chatbot-sprite-thinking',
  attentive: 'chatbot-sprite-attentive',
};

const EXPRESSION_ALT_MAP: Record<ChatbotExpression, string> = {
  greeting: 'Asisten RakitenDW menyapa dengan ramah',
  happy: 'Asisten RakitenDW tersenyum senang membantu',
  thinking: 'Asisten RakitenDW sedang menyiapkan jawaban',
  attentive: 'Asisten RakitenDW sedang menyimak pertanyaan Anda',
};

const SIZE_CLASS_MAP: Record<ChatbotAvatarSize, string> = {
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
};

interface ChatbotCharacterAvatarProps {
  expression?: ChatbotExpression;
  size?: ChatbotAvatarSize;
  rounded?: 'full' | 'xl' | '2xl';
  className?: string;
  decorative?: boolean;
}

export function ChatbotCharacterAvatar({
  expression = 'greeting',
  size = 'md',
  rounded = 'full',
  className = '',
  decorative = false,
}: ChatbotCharacterAvatarProps) {
  const roundedClass =
    rounded === 'full' ? 'rounded-full' : rounded === '2xl' ? 'rounded-2xl' : 'rounded-xl';

  return (
    <span
      className={`relative inline-block shrink-0 overflow-hidden bg-[#E7F0FA] select-none ${SIZE_CLASS_MAP[size]} ${roundedClass} ${className}`}
      aria-hidden={decorative || undefined}
    >
      <img
        src={CHATBOT_CHARACTER_SHEET_SRC}
        alt={decorative ? '' : EXPRESSION_ALT_MAP[expression]}
        draggable={false}
        className={`chatbot-sprite-img ${EXPRESSION_CLASS_MAP[expression]}`}
      />
    </span>
  );
}
