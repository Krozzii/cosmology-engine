import {ProfileFields,term} from './ProfileFields'
import {preset} from './profiles'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Dice5 } from 'lucide-react'
import { bi as t } from './preferences'
import { tr } from './i18n'
import { Modal, IdentityFields } from './Dialogs'
import { uid, type Project, type System, type World } from './data'
import type { GenerationRequest } from './generate.worker'
import { allows, colors, kinds, parents, sceneKind, validGraph, type Kind, type Structure } from './structure'
import './wizard.css'

type Creation = Kind | 'empty' | 'system' | 'world'
type Step = 'type' | 'details' | 'generation' | 'location' | 'review'
type WizardProps = {
  project?: Project
  current?: string
  close: () => void
  done: (project: Project, id: string) => void
}

const structureKinds = Object.keys(kinds) as Kind[]
const shapes = ['spiral', 'elliptical', 'irregular'] as const
const densities = [1, 2, 3] as const
const proceduralColors = ['#99cbff', '#68e2ea', '#cfabff', '#92ffda', '#e5b882', '#ffb998']
const templates = ['continents', 'pangaea', 'archipelago'] as const satisfies GenerationRequest['template'][]
const lights = ['gold', 'red', 'blue'] as const satisfies System['light'][]
const randomSeed = () => String(crypto.getRandomValues(new Uint32Array(1))[0])
const isStructure = (kind: Creation | undefined): kind is Kind => !!kind && Object.hasOwn(kinds, kind)

export function Wizard({ project, current, close, done }: WizardProps) {
  const [projectId] = useState(uid)
  const [id] = useState(uid)
  const [systemId] = useState(uid)
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [step, setStep] = useState<Step>('type')
  const [kind, setKind] = useState<Creation>()
  const [projectName, setProjectName] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [seed, setSeed] = useState(randomSeed)
  const [mode, setMode] = useState<'manual' | 'procedural'>('manual')
  const [color, setColor] = useState(colors.galaxy)
  const [shape, setShape] = useState<Structure['shape']>('spiral')
  const [density, setDensity] = useState<Structure['density']>(2)
  const [light, setLight] = useState<NonNullable<System['light']>>('gold')
  const [template, setTemplate] = useState<GenerationRequest['template']>('continents')
  const [profile,setProfile]=useState(()=>preset('terrestrial'))
  const [land, setLand] = useState(34)
  const [location, setLocation] = useState('')
  const [galaxy, setGalaxy] = useState('')
  const [attach, setAttach] = useState(false)
  const [error, setError] = useState('')

  const nodes = project?.nodes ?? []
  const systems = project?.systems ?? []
  const here = nodes.find(node => node.id === current)
  const hereSystem = systems.find(system => system.id === current)
  const galaxies = nodes.filter(node => node.kind === 'galaxy')
  const destinations = isStructure(kind) ? nodes.filter(node =>
    kind === 'outer' ? node.kind === 'higher' : allows(nodes, kind, id, node),
  ) : []
  const sceneStructure = isStructure(kind) && sceneKind(kind)
  const seeded = kind === 'world' || sceneStructure
  const steps: Step[] = ['type', 'details']
  if (seeded) steps.push('generation')
  if (kind !== 'empty') steps.push('location')
  steps.push('review')
  const index = steps.indexOf(step)
  const hasAttach = isStructure(kind) && (!location && !!here && !here.parent && parents[here.kind].includes(kind) ||
    kind === 'galaxy' && !!hereSystem && !hereSystem.galaxy)
  const attachTarget = here?.name ?? hereSystem?.name
  const newSystemName = t(`Sistema de ${name.trim()}`, `${name.trim()} System`)
  const title = t('Creación guiada', 'Guided creation')
  const stepTitle: Record<Step, string> = {
    type: t('Elige qué crear', 'Choose what to create'),
    details: t('Propiedades', 'Properties'),
    generation: t('Generación', 'Generation'),
    location: t('Ubicación', 'Location'),
    review: t('Revisa la creación', 'Review creation'),
  }
  const extraKinds = { empty: t('Proyecto vacío', 'Empty project'), system: t('Sistema estelar', 'Star system'), world: t('Planeta', 'Planet') }
  const label = (value: Creation) => isStructure(value) ? tr(kinds[value]) : extraKinds[value]
  const shapeLabels = { spiral: t('Espiral', 'Spiral'), elliptical: t('Elíptica', 'Elliptical'), irregular: t('Irregular', 'Irregular') }
  const densityLabels = [t('Baja', 'Low'), t('Media', 'Medium'), t('Alta', 'High')]
  const lightLabels = { gold: t('Dorado', 'Gold'), red: t('Rojo', 'Red'), blue: t('Azul', 'Blue') }
  const templateLabels = { continents: t('Continentes', 'Continents'), pangaea: t('Supercontinente', 'Supercontinent'), archipelago: t('Archipiélago', 'Archipelago') }
  const place = t('Raíz del proyecto', 'Project root')

  useEffect(() => {
    heading.current?.focus()
  }, [step])

  function choose(next: Creation) {
    setKind(next)
    setMode('manual')
    setColor(isStructure(next) ? colors[next] : colors.galaxy)
    setShape('spiral')
    setDensity(2)
    setAttach(true)
    setGalaxy(here?.kind === 'galaxy' ? here.id : '')
    if (next === 'world') {
      const localSystem = hereSystem ?? systems.find(system => here?.kind === 'galaxy' && system.galaxy === here.id) ??
        (!here ? systems[0] : undefined)
      setLocation(localSystem?.id ?? '')
    } else if (next === 'outer') setLocation(here?.kind === 'higher' ? here.id : '')
    else if (isStructure(next) && here && allows(nodes, next, id, here)) setLocation(here.id)
    else setLocation('')
  }

  function finish() {
    if (!kind) return
    const details = { name: name.trim(), description: description.trim() }
    const base: Project = project ?? { id: projectId, name: projectName.trim(), description: kind === 'empty' ? details.description : '', systems: [], nodes: [] }
    if (kind === 'empty') return done(base, '')

    let next: Project
    if (kind === 'world') {
      const world: World & { deferred: true } = {
        ...details, id, profile, deferred: true, seed: Number(seed), radius: 6371, landFraction: profile.type==='ocean'?.12:land / 100,
        template, texture: '', mask: '', continents: [], cities: [],
      }
      const target = systems.find(system => system.id === location)
      next = { ...base, systems: target ? systems.map(system => system.id === target.id ?
        { ...system, worlds: [...system.worlds, world] } : system) :
        [...systems, { id: systemId, name: newSystemName.slice(0, 60), description: '', light: 'gold', galaxy, worlds: [world] }] }
    } else if (kind === 'system') {
      next = { ...base, systems: [...systems, { ...details, id, light, galaxy, worlds: [] }] }
    } else {
      const value = Number(seed)
      const procedural = sceneStructure && mode === 'procedural'
      const node: Structure = {
        ...details, id, kind, seed: value, color: procedural ? proceduralColors[value % proceduralColors.length] : color,
        shape: procedural ? shapes[(value >>> 8) % shapes.length] : shape,
        density: procedural ? densities[(value >>> 16) % densities.length] : density,
        parent: kind === 'outer' ? '' : location,
        links: kind === 'outer' && location ? [{ type: 'transcendence', target: location }] : [],
        quantity: 'unknown', source: t('Creación propia', 'Original creation'),
      }
      const include = hasAttach && attach
      next = {
        ...base,
        nodes: [...nodes.map(existing => include && existing.id === current ? { ...existing, parent: id } : existing), node],
        systems: include && hereSystem ? systems.map(system => system.id === current ? { ...system, galaxy: id } : system) : systems,
      }
    }
    if (!validGraph({ ...next, nodes: next.nodes ?? [] })) {
      setError(t('Revisa la ubicación y las relaciones para continuar.', 'Review the location and relationships to continue.'))
      return
    }
    done(next, id)
  }

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!kind) return
    if (step === 'review') finish()
    else setStep(steps[index + 1])
  }

  const systemName = systems.find(system => system.id === location)?.name
  const galaxyName = galaxies.find(node => node.id === galaxy)?.name
  const destinationName = destinations.find(node => node.id === location)?.name
  const locationName = kind === 'world' ? systemName ?? newSystemName.slice(0, 60) :
    (kind === 'system' ? galaxyName : destinationName) ?? place

  return <Modal title={title} close={close}>
    <form className="creation-wizard" onSubmit={advance} aria-labelledby={headingId}>
      <div className="wizard-heading">
        <h3 id={headingId} ref={heading} tabIndex={-1}>{stepTitle[step]}</h3>
        <span>{t(`Paso ${index + 1} de ${steps.length}`, `Step ${index + 1} of ${steps.length}`)}</span>
      </div>

      {step === 'type' && <fieldset className="wizard-types" aria-labelledby={headingId}>
        {([...(project ? [] : ['empty' as const]), 'world', 'system', ...structureKinds] as Creation[]).map(value =>
          <label className="wizard-choice" key={value}>
            <input type="radio" name="creation" value={value} checked={kind === value} onChange={() => choose(value)} />
            {label(value)}
          </label>,
        )}
      </fieldset>}

      {step === 'details' && <>
        {!project && <label>{t('Nombre del proyecto', 'Project name')}
          <input value={projectName} onChange={event => setProjectName(event.target.value)} maxLength={60} required pattern=".*\S.*" />
        </label>}
        <IdentityFields entity={{name,description}} limit={isStructure(kind)?80:60}
          hideName={kind==='empty'} setName={setName} setDescription={setDescription}/>
        {kind === 'system' && <label>{t('Aspecto estelar', 'Star appearance')}
          <select value={light} onChange={event => setLight(event.target.value as typeof light)}>
            {lights.map(value => <option key={value} value={value}>{lightLabels[value]}</option>)}
          </select>
        </label>}
        {isStructure(kind) && !sceneStructure && <label>{t('Color', 'Color')}
          <input type="color" value={color} onChange={event => setColor(event.target.value)} />
        </label>}
      </>}

      {step === 'generation' && <>
        {sceneStructure && <label>{t('Apariencia', 'Appearance')}
          <select value={mode} onChange={event => setMode(event.target.value as typeof mode)}>
            <option value="manual">{t('Configurar manualmente', 'Set manually')}</option>
            <option value="procedural">{t('Generar a partir de la semilla', 'Generate from seed')}</option>
          </select>
        </label>}
        <div className="wizard-seed">
          <label>{t('Semilla', 'Seed')}
            <input type="number" min={0} max={4294967295} value={seed} onChange={event => setSeed(event.target.value)} required />
          </label>
          <button type="button" aria-label={t('Semilla aleatoria', 'Random seed')} onClick={() => setSeed(randomSeed())}><Dice5 /></button>
        </div>
        {kind === 'world' && <>
          <ProfileFields initial={profile} onChange={setProfile}/>
          {profile.cartography&&profile.liquid&&<label>{t('Plantilla', 'Template')}
            <select value={template} onChange={event => setTemplate(event.target.value as typeof template)}>
              {templates.map(value => <option key={value} value={value}>{templateLabels[value]}</option>)}
            </select>
          </label>}
          {profile.cartography&&profile.liquid&&profile.type!=='ocean'&&<label>{t(`Tierra ${land} % · Océano ${100 - land} %`, `Land ${land}% · Ocean ${100 - land}%`)}
            <input type="range" min={15} max={65} step={1} value={land} onChange={event => setLand(Number(event.target.value))} />
          </label>}
        </>}
        {sceneStructure && mode === 'manual' && <div className="wizard-appearance">
          <label>{t('Color', 'Color')}<input type="color" value={color} onChange={event => setColor(event.target.value)} /></label>
          {kind === 'galaxy' && <label>{t('Forma galáctica', 'Galaxy shape')}
            <select value={shape} onChange={event => setShape(event.target.value as typeof shape)}>
              {shapes.map(value => <option key={value} value={value}>{shapeLabels[value]}</option>)}
            </select>
          </label>}
          {(kind === 'galaxy' || kind === 'universe') && <label>{t('Densidad visual', 'Visual density')}
            <select value={density} onChange={event => setDensity(Number(event.target.value))}>
              {densities.map(value => <option key={value} value={value}>{densityLabels[value - 1]}</option>)}
            </select>
          </label>}
        </div>}
      </>}

      {step === 'location' && <>
        {kind === 'world' && <label>{t('Sistema estelar', 'Star system')}
          <select value={location} onChange={event => setLocation(event.target.value)}>
            {systems.map(system => <option key={system.id} value={system.id}>{system.name}</option>)}
            <option value="">{t('Crear sistema automáticamente', 'Create a system automatically')}</option>
          </select>
        </label>}
        {(kind === 'system' || kind === 'world' && !location) && <label>{t('Galaxia', 'Galaxy')}
          <select value={galaxy} onChange={event => setGalaxy(event.target.value)}>
            <option value="">{place}</option>
            {galaxies.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}
          </select>
        </label>}
        {isStructure(kind) && <label>{kind === 'outer' ? t('Trasciende a', 'Transcends') :
          sceneStructure ? t('Contenida en', 'Contained in') : t('Estructura asociada', 'Associated structure')}
          <select value={location} onChange={event => setLocation(event.target.value)}>
            <option value="">{kind === 'outer' ? t('Sin relación', 'No relationship') : place}</option>
            {destinations.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}
          </select>
        </label>}
        {hasAttach && <label className="check">
          <input type="checkbox" checked={attach} onChange={event => setAttach(event.target.checked)} />
          {t(`Incluir ${attachTarget} en la nueva estructura`, `Include ${attachTarget} in the new structure`)}
        </label>}
      </>}

      {step === 'review' && kind && <>
        <dl className="wizard-summary">
          <dt>{t('Proyecto', 'Project')}</dt><dd>{project?.name ?? projectName.trim()}</dd>
          <dt>{t('Tipo', 'Type')}</dt><dd>{label(kind)}</dd>
          {kind !== 'empty' && <>
            <dt>{t('Nombre', 'Name')}</dt><dd>{name.trim()}</dd>
            <dt>{kind === 'outer' && location ? t('Trasciende a', 'Transcends') : t('Ubicación', 'Location')}</dt><dd>{locationName}</dd>
          </>}
          {description.trim() && <><dt>{t('Descripción', 'Description')}</dt><dd>{description.trim()}</dd></>}
          {kind === 'world' && !systemName && galaxyName && <><dt>{t('Galaxia', 'Galaxy')}</dt><dd>{galaxyName}</dd></>}
          {kind === 'system' && <><dt>{t('Aspecto estelar', 'Star appearance')}</dt><dd>{lightLabels[light]}</dd></>}
          {seeded && <><dt>{t('Semilla', 'Seed')}</dt><dd>{seed}</dd></>}
          {kind === 'world' && <><dt>{t('Plantilla', 'Template')}</dt><dd>{term(profile.type)}{profile.cartography&&profile.liquid?' · '+templateLabels[template]:''}</dd></>}
          {sceneStructure && <><dt>{t('Apariencia', 'Appearance')}</dt><dd>{mode === 'procedural' ? t('Procedural', 'Procedural') : `${color}${kind === 'galaxy' ? ` · ${shapeLabels[shape]}` : ''}${kind === 'galaxy' || kind === 'universe' ? ` · ${densityLabels[density - 1]}` : ''}`}</dd></>}
          {hasAttach && attach && <><dt>{t('Incluye', 'Includes')}</dt><dd>{attachTarget}</dd></>}
        </dl>
        {kind === 'world' && <p className="wizard-note">{t('El terreno se generará al abrir el planeta.', 'Terrain will generate when the planet opens.')}</p>}
      </>}

      {error && <p role="alert">{error}</p>}
      <div className="actions wizard-actions">
        <button type="button" onClick={close}>{t('Cancelar', 'Cancel')}</button>
        {index > 0 && <button type="button" onClick={() => { setError(''); setStep(steps[index - 1]) }}>{t('Atrás', 'Back')}</button>}
        <button type="submit" className="save" disabled={!kind}>{step === 'review' ? t('Confirmar creación', 'Confirm creation') : t('Continuar', 'Continue')}</button>
      </div>
    </form>
  </Modal>
}
