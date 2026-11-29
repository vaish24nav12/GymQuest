import {
  Activity, Award, Ban, BarChart3, Bell, Bookmark, BookOpen, Brain, Calendar, Check, CheckCircle2,
  ChevronDown, ChevronRight, Circle, Clock, Compass, CreditCard, Crown, Download,
  Dumbbell, Eye, EyeOff, Flag, Flame, Footprints, Gem, Gift, Heart, HeartHandshake,
  Home, Info, Leaf, ListTodo, Loader2, Lock, LogOut, Map, Maximize2, Menu, MessageCircle, Minimize2, Monitor, Moon,
  MoreHorizontal,
  Pause, Play, Plus, RotateCcw, Search, Send, Settings, Share2, Shield, SkipForward, Sparkles, Square, Star,
  Sun, Target, Timer, Trash2, TrendingUp, Trophy, User, UserMinus, UserPlus, Users, Volume2,
  VolumeX, Waves, X, Zap, type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  Activity, Award, Ban, BarChart3, Bell, Bookmark, BookOpen, Brain, Calendar, Check, CheckCircle2,
  ChevronDown, ChevronRight, Circle, Clock, Compass, CreditCard, Crown, Download,
  Dumbbell, Eye, EyeOff, Flag, Flame, Footprints, Gem, Gift, Heart, HeartHandshake,
  Home, Info, Leaf, ListTodo, Loader2, Lock, LogOut, Map, Maximize2, Menu, MessageCircle, Minimize2, Monitor, Moon,
  MoreHorizontal,
  Pause, Play, Plus, RotateCcw, Search, Send, Settings, Share2, Shield, SkipForward, Sparkles, Square, Star,
  Sun, Target, Timer, Trash2, TrendingUp, Trophy, User, UserMinus, UserPlus, Users, Volume2,
  VolumeX, Waves, X, Zap,
};

export function Icon({
  name,
  className,
  size = 18,
  strokeWidth = 1.8,
}: {
  name: string;
  className?: string;
  size?: number;
  strokeWidth?: number;
}) {
  const Component = icons[name] ?? Sparkles;
  return <Component className={className} size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}
