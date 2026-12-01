import React from 'react';
import { Image } from 'react-native';

// Logo do CleanSynk: "icone" = quadrado azul com a máquina branca; "azul" e "branca" = só a máquina, para fundo claro ou escuro
const IMAGENS = {
  icone: require('../../assets/images/logo-icone.png'),
  azul: require('../../assets/images/logo-azul.png'),
  branca: require('../../assets/images/logo-branca.png'),
};

export default function Logo({ variante = 'icone', tamanho }: { variante?: keyof typeof IMAGENS; tamanho: number }) {
  return <Image source={IMAGENS[variante]} style={{ width: tamanho, height: tamanho }} accessibilityLabel="CleanSynk" />;
}
