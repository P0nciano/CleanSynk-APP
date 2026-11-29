import React from 'react';
import { Image } from 'react-native';

// Ícone da marca (máquina da logo, fundo preto), com cantos arredondados de ícone de app
export default function LogoIcone({ tamanho }: { tamanho: number }) {
  return (
    <Image
      source={require('../../assets/images/logo-icone.png')}
      style={{ width: tamanho, height: tamanho, borderRadius: tamanho * 0.25 }}
      accessibilityLabel="CleanSynk"
    />
  );
}
