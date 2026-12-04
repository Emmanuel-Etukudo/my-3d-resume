import { HERO_SCREEN } from '../data/screens'

// Background used when WebGL isn't available: the stage gradient plus a still phone showing the lock screen,
// so the page still looks intentional and all the HTML content stays readable.
export default function StaticStage() {
  return (
    <div className="static-stage" aria-hidden="true">
      <div className="static-phone">
        <img src={`${import.meta.env.BASE_URL}${HERO_SCREEN}`} alt="" />
      </div>
    </div>
  )
}
