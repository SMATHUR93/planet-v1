import React, { useState, useMemo, useLayoutEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { Sphere, OrbitControls, PerspectiveCamera } from '@react-three/drei'
import * as THREE from 'three'

/**
 * TILE COMPONENT
 * Representing Land/Elevation on the planet.
 */
const Tile = ({ cell, height, isSurrounded, onLeftClick, onRightClick }) => {
  const groupRef = useRef()

  useLayoutEffect(() => {
    if (groupRef.current) {
      // Orient to face out from sphere center
      groupRef.current.lookAt(cell.center.clone().add(cell.normal))
    }
  }, [cell])

  return (
    <group ref={groupRef} position={cell.center}>
      {height === 0 ? (
        // WATER SLOT: Click to create land
        <mesh onClick={(e) => { e.stopPropagation(); onLeftClick(cell.id); }}>
          <circleGeometry args={[0.15, 6]} />
          <meshBasicMaterial color="white" transparent opacity={0.1} />
        </mesh>
      ) : (
        // LAND TILE
        <mesh
          onClick={(e) => { e.stopPropagation(); onLeftClick(cell.id); }}
          onContextMenu={(e) => {
            e.stopPropagation();
            e.nativeEvent.preventDefault();
            onRightClick(cell.id);
          }}
          // The Z-scale represents the elevation
          position={[0, 0, (height * 0.1) / 2]}
        >
          {/* Height increases with elevation clicks */}
          <boxGeometry args={[0.28, 0.28, height * 0.1]} />
          <meshStandardMaterial
            color={isSurrounded ? "#f1c40f" : "#27ae60"} // Yellow if surrounded, Green if lone
            flatShading
          />
        </mesh>
      )}
    </group>
  )
}

/**
 * PLANET COMPONENT
 */
const Planet = () => {
  const [tileData, setTileData] = useState({}) // { cellId: height }

  const world = useMemo(() => {
    const radius = 2
    const geo = new THREE.IcosahedronGeometry(radius, 2)
    const pos = geo.attributes.position.array
    const cells = []
    const edgeMap = {}

    for (let i = 0; i < pos.length; i += 9) {
      const v = [
        new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]),
        new THREE.Vector3(pos[i + 3], pos[i + 4], pos[i + 5]),
        new THREE.Vector3(pos[i + 6], pos[i + 7], pos[i + 8])
      ]
      const center = new THREE.Vector3().add(v[0]).add(v[1]).add(v[2]).divideScalar(3)
      const normal = center.clone().normalize()
      const cellId = i / 9
      const offsetCenter = normal.clone().multiplyScalar(radius + 0.02)

      const edges = [
        [v[0], v[1]].map(p => p.toArray().join('|')).sort().join('>>'),
        [v[1], v[2]].map(p => p.toArray().join('|')).sort().join('>>'),
        [v[2], v[0]].map(p => p.toArray().join('|')).sort().join('>>')
      ]

      edges.forEach(edge => {
        if (!edgeMap[edge]) edgeMap[edge] = []
        edgeMap[edge].push(cellId)
      })

      cells.push({ id: cellId, center: offsetCenter, normal, neighborIds: [] })
    }

    Object.values(edgeMap).forEach(sharedBy => {
      if (sharedBy.length === 2) {
        const [idA, idB] = sharedBy
        cells[idA].neighborIds.push(idB)
        cells[idB].neighborIds.push(idA)
      }
    })

    return cells
  }, [])

  const handleAdd = (id) => {
    setTileData(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
  }

  const handleRemove = (id) => {
    setTileData(prev => {
      const next = { ...prev }
      if (next[id] > 1) next[id] -= 1
      else delete next[id]
      return next
    })
  }

  return (
    <group>
      {/* THE WATER CORE */}
      <mesh receiveShadow>
        <sphereGeometry args={[2, 32, 32]} />
        <meshStandardMaterial color="#2980b9" roughness={0.3} metalness={0.2} />
      </mesh>

      {/* THE LAND TILES */}
      {world.map((cell) => {
        // Surround Logic: All neighbors must have height > 0
        const neighbors = cell.neighborIds
        const isSurrounded = neighbors.length > 0 && neighbors.every(nId => (tileData[nId] || 0) > 0)

        return (
          <Tile
            key={cell.id}
            cell={cell}
            height={tileData[cell.id] || 0}
            isSurrounded={isSurrounded}
            onLeftClick={handleAdd}
            onRightClick={handleRemove}
          />
        )
      })}
    </group>
  )
}

/**
 * SCENE BOILERPLATE
 */
export default function App() {
  return (
    <>
      <Canvas style={{
        height: '100vh',
        width: '100vw',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        background: `#87CEEB` // 'linear-gradient(#DAD4F7, #FFFFFF)'
      }} shadows>
        <PerspectiveCamera makeDefault position={[0, 0, 5]} />
        <OrbitControls enablePan={false} />

        <ambientLight intensity={0.8} />

        <Sphere args={[2, 3.2, 3.2]} position={[10, 0, 15]}>
          <meshStandardMaterial emissive={'#ffffff'} emissiveIntensity={5} color={'#ffffff'} />
          <pointLight
            args={['#ffffff', 5, 0, 0.1]}
            position={[5, 0, 0]}
          />
        </Sphere>

        {/* <directionalLight position={[50, 10, 5]} intensity={12} />
        <pointLight position={[-5, -5, -5]} intensity={0.5} color="white" /> */}

        <Planet />
      </Canvas>
    </>
  )
}