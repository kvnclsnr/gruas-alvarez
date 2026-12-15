---
title: 'Vehículos y carga que transportamos'
description: 'Transportamos carros, camionetas, maquinaria de obra y otras cargas en Santa Marta y otros destinos.'

# EVERYTHING WE TRANSPORT, IN THE ORDER OF THE PAGE AND OF THE PHOTO VIEWER
# - `photo`: `image`, THE PATH OF THE PHOTO INSIDE `src/assets/photos/`, AND `alt`, WHAT IT REALLY SHOWS
#   (4:3 WORKS BEST, ABOUT 1440 × 1080; ASTRO MAKES THE SMALLER WEBP COPIES). WITHOUT `photo`, THE ITEM SHOWS `photoPlaceholder`
# - `isFeatured: true`: THE ITEM SPANS TWO COLUMNS OF THE GRID
categories:
  - title: 'Vehículos'
    photo:
      image: 'cargo/vehicles.png'
      alt: 'Grúa de Grúas Alvarez con un carro deportivo blanco sobre la plancha'
  
  - title: 'Montacargas'
    photo:
      image: 'cargo/forklift.png'
      alt: 'Grúa con un montacargas blanco sobre la plancha'
  
  - title: 'Minicargadores'
    photo:
      image: 'cargo/skid-steers.png'
      alt: 'Grúa con un minicargador verde sobre la plancha'
  
  - title: 'Miniexcavadoras'
    photo:
      image: 'cargo/mini-excavators.png'
      alt: 'Grúa con una miniexcavadora naranja sobre la plancha'
  
  - title: 'Vibrocompactadores'
    photo:
      image: 'cargo/vibrocompactors.png'
      alt: 'Grúa con un vibrocompactador amarillo de doble rodillo sobre la plancha'
  
  - title: 'Tolvas'
    photo:
      image: 'cargo/hoppers.png'
      alt: 'Grúa con una tolva metálica azul sobre la plancha'
  
  - title: 'Tuberías'
    photo:
      image: 'cargo/pipes.png'
      alt: 'Grúa cargada con tubos corrugados blancos de gran diámetro'
  
  - title: 'Plataformas'
    photo:
      image: 'cargo/platforms.png'
      alt: 'Grúa con una plataforma elevadora de tijera naranja sobre la plancha'

# WHAT AN ITEM WITHOUT A PHOTO SHOWS
photoPlaceholder: 'Foto próximamente'

# THE QUIET LINE RIGHT BELOW THE PHOTOS, ABOVE THE PANEL
privacyNote: 'Placas ocultas por privacidad.'

# THE PANEL BELOW THE GRID
note:
  title: 'Maquinaria y otras cargas'
  text: 'Cuéntanos el peso, las medidas y cómo es el acceso al lugar. Con esos datos coordinaremos el traslado.'

# THE PHOTO VIEWER. IN THE BRACES: {category} IS THE NAME OF THE ITEM, {position} THE NUMBER OF THE PHOTO AND {count} HOW MANY THERE ARE
viewer:
  # WHAT SCREEN READERS CALL THE VIEWER
  label: 'Fotos de lo que transportamos'
  # WHAT SCREEN READERS HEAR ON EACH PHOTO OF THE GRID; {category} GOES IN LOWERCASE
  enlargeLabel: 'Ampliar foto de {category}'
  closeLabel: 'Cerrar'
  previousLabel: 'Foto anterior'
  nextLabel: 'Foto siguiente'
  # THE LINE UNDER THE NAME ON EACH PHOTO; {position} IS SHOWN IN BOLD
  counter: 'Foto {position} de {count}'
  # WHAT SCREEN READERS HEAR ON EACH NEW PHOTO
  announcement: '{category}, foto {position} de {count}'
---
