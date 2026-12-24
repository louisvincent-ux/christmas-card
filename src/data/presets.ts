import type { CardData } from '../types';

export const DEFAULT_GREETING =
  '圣诞节快乐！愿这棵会发光的 3D 圣诞树，把温暖、平安与好运送到你身边。';

export const FORMAL_PRESETS: Record<'tongtong' | 'cui', CardData> = {
  tongtong: {
    greeting:
      '圣诞节快乐！谢谢您一直以来的关心和温柔陪伴，送您一棵会发光的 3D 圣诞树，愿您每天开开心心、平安健康、万事顺意！',
    signature: '彤彤',
    style: 'crimson',
  },
  cui: {
    greeting:
      '各位家长圣诞快乐！冬日渐寒，星光愈暖，感谢大家一直以来的信任、理解与支持。愿这棵会发光的 3D 圣诞树，把平安、喜乐与好运送到每一位家人身边，祝您和家人岁岁常安、阖家幸福！',
    signature: '崔老师',
    style: 'emerald',
  },
};
