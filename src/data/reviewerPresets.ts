import { ReviewerPreset } from '../types';
import { ASSETS } from '../utils/assets';

export const REVIEWER_PRESETS: ReviewerPreset[] = [
  {
    id: 'preset-familia',
    categoryLabel: 'Família com Crianças',
    authorName: 'Eric',
    authorLocation: 'McKinney, EUA',
    authorAvatarUrl: ASSETS.REVIEWER_ERIC,
    tripType: 'Viajou com crianças',
    rating: 5,
    comment:
      'Uma das melhores acomodações em que ficamos no Airbnb. Só gostaríamos de ter ficado mais dias, pois há muito para ver e fazer na região. Não vemos a hora de voltar.',
    dateText: '2 meses atrás',
  },
  {
    id: 'preset-casal',
    categoryLabel: 'Casal em Lua de Mel / Romântico',
    authorName: 'Theo',
    authorLocation: 'Annecy, França',
    authorAvatarUrl: ASSETS.REVIEWER_THEO,
    tripType: 'Viajou em casal',
    rating: 5,
    comment:
      'Simplesmente excepcional. O chalé é novo e limpo. Um local incrível que transmite paz e sossego. Se tiver a nossa sorte e o céu estiver sem nuvens, você pode ver a Via Láctea e acordar com um nascer do sol lindo.',
    dateText: '2 meses atrás',
  },
  {
    id: 'preset-nomade',
    categoryLabel: 'Nômade Digital & Home Office',
    authorName: 'Mariana Costa',
    authorLocation: 'São Paulo, Brasil',
    authorAvatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    tripType: 'Estadia a trabalho',
    rating: 5,
    comment:
      'A conexão de internet é impecável (mais de 400 Mbps estáveis), permitiu fazer chamadas de vídeo em 4K e trabalhar tranquilamente. O silêncio do ambiente e a vista panorâmica tornam o foco surreal. Recomendo de olhos fechados!',
    dateText: '1 mês atrás',
  },
  {
    id: 'preset-aniversario',
    categoryLabel: 'Comemoração Especial',
    authorName: 'Lucas Albuquerque',
    authorLocation: 'Belo Horizonte, Brasil',
    authorAvatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    tripType: 'Viagem em grupo',
    rating: 5,
    comment:
      'Comemoramos o aniversário de casamento aqui e foi a melhor escolha de nossas vidas. A jacuzzi ao luar sob as estrelas é mágica, a cozinha é completíssima e a anfitriã nos deu todo o suporte com dicas locais maravilhosas.',
    dateText: '3 semanas atrás',
  },
  {
    id: 'preset-internacional',
    categoryLabel: 'Turista Internacional',
    authorName: 'Sophia Jenkins',
    authorLocation: 'Austin, Texas',
    authorAvatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    tripType: 'Viagem solo',
    rating: 5,
    comment:
      'Absolute sanctuary in the desert. The check-in was seamless with the smart keypad, every single detail was spotlessly clean, and the host communication was five stars throughout my stay.',
    dateText: '1 semana atrás',
  },
  {
    id: 'preset-fim-de-semana',
    categoryLabel: 'Refúgio de Fim de Semana',
    authorName: 'Carlos Eduardo',
    authorLocation: 'Curitiba, Brasil',
    authorAvatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    tripType: 'Descanso e lazer',
    rating: 5,
    comment:
      'Imóvel impecável, muito superior ao que as fotos conseguem transmitir. Cama super confortável, roupas de cama de algodão egípcio e uma área externa privativa incomparável. Voltaremos com certeza.',
    dateText: 'há 4 dias',
  },
];
