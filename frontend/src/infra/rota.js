/**
 * Endereço → ponto no mapa → distância de carro.
 * Usa serviços gratuitos do OpenStreetMap (Nominatim e OSRM), que não pedem chave.
 */

/** @typedef {{lat: number, lon: number}} Ponto */
/** @typedef {{metros: number, linha: [number, number][]}} Rota  linha: pares [lat, lon] */

/**
 * @param {string} endereco
 * @param {typeof fetch} [buscar]
 * @returns {Promise<Ponto|null>} null quando o endereço não é encontrado
 */
export async function acharEndereco(endereco, buscar = fetch) {
  const consulta = new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: 'br', q: endereco });
  const resposta = await buscar(`https://nominatim.openstreetmap.org/search?${consulta}`, {
    headers: { 'Accept-Language': 'pt-BR' },
  });
  if (!resposta.ok) throw new Error('Busca de endereço indisponível');
  const [primeiro] = await resposta.json();
  return primeiro ? { lat: Number(primeiro.lat), lon: Number(primeiro.lon) } : null;
}

/**
 * @param {Ponto} partida
 * @param {Ponto} chegada
 * @param {typeof fetch} [buscar]
 * @returns {Promise<Rota|null>} null quando não há caminho de carro entre os pontos
 */
export async function calcularRota(partida, chegada, buscar = fetch) {
  const pontos = `${partida.lon},${partida.lat};${chegada.lon},${chegada.lat}`;
  const resposta = await buscar(
    `https://router.project-osrm.org/route/v1/driving/${pontos}?overview=full&geometries=geojson`,
  );
  if (!resposta.ok) throw new Error('Cálculo de rota indisponível');
  const { routes } = await resposta.json();
  if (!routes?.length) return null;
  const [melhor] = routes;
  return {
    metros: melhor.distance,
    linha: melhor.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
  };
}
